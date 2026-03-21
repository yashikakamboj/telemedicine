module FormBuilder
  class SessionFinalizer
    UUID_REGEX = /\A[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/i
    SENSITIVE_FORM_KEY_REGEX = /\A(password|password_confirmation|password_confirm|passcode)\z/i

    def self.call(session:)
      new(session:).call
    end

    def initialize(session:)
      @session = session
    end

    def call
      raise FlowError, "Session is not complete" unless @session.status_completed?
      raise FlowError, "Session already submitted" if @session.submitted_at.present?

      patient = @session.patient
      raise FlowError, "Patient authentication is required before submission" unless patient
      submission_time = Time.current
      session_metadata = @session.metadata.to_h.deep_stringify_keys

      form_data = sanitize_form_data(@session.answers.to_h.deep_stringify_keys).merge(
        "_form_builder" => base_form_builder_payload(session_metadata: session_metadata, submission_time: submission_time)
      )

      catalog_assignments = FormBuilder::CatalogAssignments.new(template: @session.intake_form_template)
      selected_package_id = uuid_or_nil(lookup_any(form_data, "package_id", "selected_package_id", "selected_plan_id"))
      selected_medication_ids = extract_uuid_array(lookup_any(form_data, "selected_medication_ids", "medication_ids"))
      selected_medication_id = uuid_or_nil(lookup_any(form_data, "medication_id", "selected_medication_id")) || selected_medication_ids.first
      selected_upsell_item_ids = extract_uuid_array(
        lookup_any(form_data, "selected_upsell_item_ids", "upsell_item_ids", "selected_addon_ids")
      )

      if selected_package_id.present? && !catalog_assignments.package_allowed?(selected_package_id)
        raise FlowError, "Selected package is not available for this form"
      end

      if selected_medication_id.present? && !catalog_assignments.medication_allowed?(selected_medication_id)
        raise FlowError, "Selected medication is not available for this form"
      end
      invalid_medications = selected_medication_ids.reject { |medication_id| catalog_assignments.medication_allowed?(medication_id) }
      if invalid_medications.any?
        raise FlowError, "One or more selected medications are not available for this form"
      end

      invalid_upsells = selected_upsell_item_ids.reject do |upsell_id|
        catalog_assignments.upsell_item_allowed?(upsell_id, selected_package_id: selected_package_id)
      end
      if invalid_upsells.any?
        raise FlowError, "One or more selected upsell items are not available for this form"
      end

      if flow_requires_auth_gate? && !auth_ready_for_submission?(patient)
        raise FlowError, "Patient login or registration is required before submission"
      end

      if flow_requires_payment_gate?(selected_package_id: selected_package_id) && !payment_ready_for_submission?(patient)
        raise FlowError, "Card setup is required before submission"
      end

      upsell_items = catalog_assignments.upsell_items_payload(
        selected_item_ids: selected_upsell_item_ids,
        selected_package_id: selected_package_id
      )

      form_data["selected_package_id"] = selected_package_id if selected_package_id.present?
      form_data["package_id"] = selected_package_id if selected_package_id.present?
      form_data["selected_medication_id"] = selected_medication_id if selected_medication_id.present?
      form_data["medication_id"] = selected_medication_id if selected_medication_id.present?
      form_data["selected_medication_ids"] = selected_medication_ids if selected_medication_ids.any?
      form_data["medication_ids"] = selected_medication_ids if selected_medication_ids.any?
      form_data["selected_upsell_item_ids"] = selected_upsell_item_ids if selected_upsell_item_ids.any?
      form_data["upsell_items"] = upsell_items if upsell_items.any?
      form_data["email"] = patient.email if form_data["email"].blank? && patient.email.present?
      form_data["phone"] = patient.phone if form_data["phone"].blank? && patient.phone.present?

      selected_package = selected_package_id.present? ? ::Package.find_by(id: selected_package_id) : nil
      selected_pharmacy_id = uuid_or_nil(lookup_any(form_data, "pharmacy_id", "selected_pharmacy_id")) || selected_package&.pharmacy_id

      form_request = patient.form_requests.create!(
        request_type: "initial",
        status: "pending",
        submitted_at: submission_time,
        package_id: selected_package_id,
        pharmacy_id: selected_pharmacy_id,
        selected_medication_id: selected_medication_id,
        duration_months: [ lookup_any(form_data, "duration_months").to_i, 1 ].max,
        form_data: form_data
      )

      Patients::InitialWeightRecorder.call(
        patient: patient,
        form_data: form_data,
        logged_on: submission_time,
        source: "initial_submission"
      )

      session_metadata = append_submission_audit_event(
        session_metadata,
        form_request_id: form_request.id,
        occurred_at: submission_time
      )
      session_metadata["form_request_id"] = form_request.id
      update_form_request_audit_snapshot!(form_request, session_metadata: session_metadata)

      @session.update!(
        submitted_at: submission_time,
        metadata: session_metadata,
        last_activity_at: submission_time
      )

      form_request
    end

    private

    def lookup_any(data, *keys)
      keys.each do |key|
        direct = data[key]
        return direct if direct.present?

        resolved = AiPipeline::JsonResolver.fetch(data, key)
        return resolved if resolved.present?
      end

      nil
    end

    def uuid_or_nil(value)
      raw = value.to_s.strip
      return nil if raw.blank?
      return raw if raw.match?(UUID_REGEX)

      nil
    end

    def extract_uuid_array(value)
      items = case value
              when Array then value
              when nil then []
              else value.to_s.split(",")
              end

      items.map(&:to_s).map(&:strip).select { |entry| entry.match?(UUID_REGEX) }.uniq
    end

    def flow_screens
      @flow_screens ||= Array(@session.intake_form_template.schema.to_h["screens"]).map { |screen| screen.to_h.deep_stringify_keys }
    end

    def flow_requires_auth_gate?
      flow_screens.any? do |screen|
        screen["requires_auth"] == true ||
          screen["type"].to_s == "auth_gate" ||
          account_screen_id?(screen["id"])
      end
    end

    def flow_requires_payment_gate?(selected_package_id:)
      return true if selected_package_id.present?

      flow_screens.any? do |screen|
        screen["requires_payment"] == true ||
          screen["type"].to_s == "payment_gate" ||
          account_screen_id?(screen["id"])
      end
    end

    def payment_ready_for_submission?(patient)
      return true if @session.gate_completed?(:payment)

      patient.respond_to?(:stripe_ready?) && patient.stripe_ready?
    end

    def auth_ready_for_submission?(patient)
      return true if @session.gate_completed?(:auth)
      patient.present?
    end

    def account_screen_id?(screen_id)
      normalized = screen_id.to_s
      normalized.include?("account_creation") || normalized.include?("create_password")
    end

    def base_form_builder_payload(session_metadata:, submission_time:)
      {
        "template_id" => @session.intake_form_template_id,
        "template_slug" => @session.intake_form_template.slug,
        "template_version" => @session.intake_form_version,
        "session_id" => @session.id,
        "flags" => @session.flags,
        "warnings" => @session.warnings,
        "calculations" => @session.calculations,
        "gate_state" => @session.gate_state,
        "session_metadata" => session_metadata,
        "timeline" => {
          "started_at" => @session.created_at&.iso8601,
          "completed_at" => @session.completed_at&.iso8601,
          "submitted_at" => submission_time.iso8601
        }
      }
    end

    def append_submission_audit_event(session_metadata, form_request_id:, occurred_at:)
      metadata = session_metadata.to_h.deep_stringify_keys
      trail = metadata.fetch("audit_trail", {}).to_h.deep_stringify_keys
      events = Array(trail["events"]).map { |entry| entry.to_h.deep_stringify_keys }
      timestamp = occurred_at.iso8601

      events << {
        "event" => "form_request_created",
        "occurred_at" => timestamp,
        "data" => {
          "form_request_id" => form_request_id,
          "session_id" => @session.id
        }
      }

      trail["events"] = events
      trail["event_count"] = events.size
      trail["last_event_at"] = timestamp
      metadata["audit_trail"] = trail
      metadata
    end

    def update_form_request_audit_snapshot!(form_request, session_metadata:)
      payload = form_request.form_data.to_h.deep_stringify_keys
      builder_payload = payload.fetch("_form_builder", {}).to_h.deep_stringify_keys
      builder_payload["session_metadata"] = session_metadata
      payload["_form_builder"] = builder_payload
      form_request.update!(form_data: payload)
    end

    def sanitize_form_data(value)
      case value
      when Hash
        value.each_with_object({}) do |(key, entry), result|
          normalized_key = key.to_s
          next if normalized_key.match?(SENSITIVE_FORM_KEY_REGEX)

          result[normalized_key] = sanitize_form_data(entry)
        end
      when Array
        value.map { |entry| sanitize_form_data(entry) }
      else
        value
      end
    end
  end
end
