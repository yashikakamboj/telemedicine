require "set"

module FormBuilder
  class SessionEngine
    SENSITIVE_AUDIT_KEY_REGEX = /(password|passcode|secret|client_secret|cvc|cvv|card_number)/i

    def initialize(session)
      @session = session
      @template = session.intake_form_template
      @schema = @template.schema.to_h.deep_stringify_keys
      @screens = Array(@schema["screens"]).map { |screen| screen.to_h.deep_stringify_keys }
      @screen_index = @screens.index_by { |screen| screen["id"].to_s }
      @catalog_assignments = FormBuilder::CatalogAssignments.new(template: @template)
    end

    def bootstrap!
      ensure_current_screen!
      ensure_authenticated_gate_state!
      ensure_saved_card_gate_state!
      advance_to_interactive_screen!
      unless audit_event_recorded?("session_bootstrapped")
        append_audit_event!(
          event: "session_bootstrapped",
          data: {
            status: @session.status,
            current_screen_id: @session.current_screen_id
          }
        )
      end
      persist!
      state_payload
    end

    def submit!(screen_id:, answers:)
      raise FlowError, "Session already completed" if @session.status_completed?

      ensure_current_screen!
      ensure_authenticated_gate_state!
      ensure_saved_card_gate_state!
      advance_to_interactive_screen!
      screen = current_screen
      raise FlowError, "No active screen available" unless screen

      incoming_screen_id = screen_id.to_s
      if incoming_screen_id.present? && incoming_screen_id != screen["id"].to_s
        raise ValidationError.new("Answers submitted for unexpected screen", details: {
          expected_screen_id: screen["id"],
          submitted_screen_id: incoming_screen_id
        })
      end

      incoming_answers = normalize_hash_payload(answers)
      validation = AnswerValidator.new(
        screen: screen,
        incoming_answers: incoming_answers,
        existing_answers: @session.answers,
        calculations: @session.calculations,
        flags: @session.flags
      ).validate!

      merged_answers = @session.answers.to_h.deep_stringify_keys.merge(validation.answers)
      calculations = CalculationEngine.new(form_schema: @schema, answers: merged_answers).run
      flags = evaluate_flags(answers: merged_answers, calculations: calculations)

      @session.last_screen_id = screen["id"]
      @session.answers = merged_answers
      @session.calculations = calculations
      @session.flags = flags
      @session.warnings = validation.warnings
      @session.last_activity_at = Time.current

      @session.current_screen_id = next_screen_id_for(screen, answers: merged_answers, calculations: calculations, flags: flags)
      if @session.current_screen_id.blank?
        @session.status = "completed"
        @session.completed_at ||= Time.current
      else
        @session.status = "in_progress"
      end

      advance_to_interactive_screen!
      append_audit_event!(
        event: "screen_answer_submitted",
        data: {
          screen_id: screen["id"],
          screen_type: screen["type"],
          incoming_answers: incoming_answers,
          normalized_answers: validation.answers,
          warnings: validation.warnings,
          status: @session.status,
          current_screen_id: @session.current_screen_id
        }
      )
      persist!
      state_payload
    end

    def mark_auth_completed!(patient:)
      @session.patient = patient
      @session.mark_gate!(
        :auth,
        completed_at: Time.current.iso8601,
        patient_id: patient.id
      )
      ensure_saved_card_gate_state!
      @session.last_activity_at = Time.current
      @session.status = "in_progress" if @session.status_blocked?

      ensure_current_screen!
      advance_to_interactive_screen!
      append_audit_event!(
        event: "auth_completed",
        data: {
          patient_id: patient.id,
          email: patient.email,
          phone: patient.phone,
          status: @session.status,
          current_screen_id: @session.current_screen_id
        }
      )
      persist!
      state_payload
    end

    def mark_payment_completed!(setup_intent_id:, payment_method_id: nil)
      @session.mark_gate!(
        :payment,
        completed_at: Time.current.iso8601,
        setup_intent_id: setup_intent_id,
        payment_method_id: payment_method_id
      )
      @session.last_activity_at = Time.current
      @session.status = "in_progress" if @session.status_blocked?

      ensure_current_screen!
      advance_to_interactive_screen!
      append_audit_event!(
        event: "payment_completed",
        data: {
          setup_intent_id: setup_intent_id,
          payment_method_id: payment_method_id,
          status: @session.status,
          current_screen_id: @session.current_screen_id
        }
      )
      persist!
      state_payload
    end

    def state_payload
      screen = current_screen
      gate = blocking_gate_for(screen)
      patient_payload = serialized_patient(@session.patient)

      {
        form: {
          id: @template.id,
          slug: @template.slug,
          name: @template.name,
          version: @session.intake_form_version
        },
        session: {
          id: @session.id,
          status: @session.status,
          patient_id: @session.patient_id,
          current_screen_id: @session.current_screen_id,
          last_screen_id: @session.last_screen_id,
          completed_at: @session.completed_at,
          submitted_at: @session.submitted_at,
          expires_at: @session.expires_at,
          flags: @session.flags,
          warnings: @session.warnings,
          gate_state: @session.gate_state
        },
        flow: {
          blocking_gate: gate,
          requires_auth: gate == "auth",
          requires_payment: gate == "payment",
          completed: @session.status_completed?
        },
        auth: {
          patient: patient_payload
        }.compact,
        current_screen: decorated_screen(screen),
        catalog: catalog_payload,
        calculations: @session.calculations,
        answers: @session.answers
      }
    end

    private

    def persist!
      @session.save! if @session.new_record? || @session.changed?
    end

    def serialized_patient(patient)
      return nil unless patient

      profile = patient.respond_to?(:profile_data) ? patient.profile_data.to_h : {}
      first_name = profile["first_name"].to_s.strip
      last_name = profile["last_name"].to_s.strip
      full_name = profile["full_name"].to_s.strip
      merged_name = [first_name, last_name].reject(&:blank?).join(" ")

      {
        id: patient.id,
        email: patient.email,
        phone: patient.phone,
        status: patient.status,
        name: profile["name"].to_s.strip.presence || full_name.presence || merged_name.presence,
        first_name: first_name.presence,
        last_name: last_name.presence,
        full_name: full_name.presence,
        avatar_url: profile["avatar_url"],
        profile_picture_url: profile["profile_picture_url"]
      }.compact
    end

    def ensure_current_screen!
      return if @session.current_screen_id.present?

      @session.current_screen_id = @template.first_screen_id
    end

    def current_screen
      @screen_index[@session.current_screen_id.to_s]
    end

    def advance_to_interactive_screen!
      visited = Set.new

      loop do
        screen = current_screen
        if screen.nil?
          mark_completed!
          break
        end

        screen_id = screen["id"].to_s
        raise FlowError, "Flow loop detected around screen '#{screen_id}'" if visited.include?(screen_id)

        visited << screen_id

        if screen_hidden?(screen)
          @session.current_screen_id = next_screen_id_for(screen)
          next
        end

        if screen_requires_auth?(screen) && @session.gate_completed?(:auth)
          @session.current_screen_id = next_screen_id_for(screen)
          next
        end

        if screen_requires_payment?(screen) && @session.gate_completed?(:payment)
          @session.current_screen_id = next_screen_id_for(screen)
          next
        end

        gate = blocking_gate_for(screen)
        if gate.present?
          @session.status = "blocked"
          break
        end

        @session.status = "in_progress" unless @session.status_completed?
        break
      end
    end

    def mark_completed!
      @session.current_screen_id = nil
      @session.status = "completed"
      @session.completed_at ||= Time.current
    end

    def blocking_gate_for(screen)
      return nil unless screen

      return "auth" if screen_requires_auth?(screen) && !@session.gate_completed?(:auth)
      return "payment" if screen_requires_payment?(screen) && !@session.gate_completed?(:payment)

      nil
    end

    def screen_requires_auth?(screen)
      screen["requires_auth"] == true || screen["type"].to_s == "auth_gate"
    end

    def screen_requires_payment?(screen)
      screen["requires_payment"] == true || screen["type"].to_s == "payment_gate"
    end

    def ensure_saved_card_gate_state!
      patient = @session.patient
      return unless patient&.respond_to?(:stripe_ready?) && patient.stripe_ready?
      return if @session.gate_completed?(:payment)

      @session.mark_gate!(
        :payment,
        completed_at: Time.current.iso8601,
        source: "saved_payment_method",
        customer_id: patient.stripe_customer_id,
        payment_method_id: patient.stripe_default_payment_method_id
      )
      append_audit_event!(
        event: "payment_restored_from_saved_card",
        data: {
          customer_id: patient.stripe_customer_id,
          payment_method_id: patient.stripe_default_payment_method_id
        }
      )
    end

    def ensure_authenticated_gate_state!
      patient = @session.patient
      return unless patient
      return if @session.gate_completed?(:auth)

      @session.mark_gate!(
        :auth,
        completed_at: Time.current.iso8601,
        patient_id: patient.id,
        source: "existing_authenticated_patient"
      )
      append_audit_event!(
        event: "auth_restored_from_session_patient",
        data: {
          patient_id: patient.id,
          email: patient.email
        }
      )
    end

    def screen_hidden?(screen)
      condition = screen["show_if"].presence || screen.dig("conditional_display", "show_if").presence
      return false if condition.blank?

      evaluator(answers: @session.answers, calculations: @session.calculations, flags: @session.flags).evaluate(condition)
    end

    def next_screen_id_for(screen, answers: nil, calculations: nil, flags: nil)
      answers ||= @session.answers
      calculations ||= @session.calculations
      flags ||= @session.flags

      logic_rules = Array(screen["next_logic"])
      if logic_rules.any?
        rule_evaluator = evaluator(answers: answers, calculations: calculations, flags: flags)
        current_answer = lookup_answer(field_id_for(screen), answers)
        else_target = nil

        logic_rules.each do |raw_rule|
          rule = raw_rule.to_h.deep_stringify_keys

          if rule["if"].present? && rule_evaluator.evaluate(rule["if"], current_answer: current_answer)
            return rule["go_to"].presence
          end

          else_target = rule["else"].presence || else_target
        end

        return else_target if else_target.present?
      end

      direct_next = screen["next"].presence
      return direct_next if direct_next

      next_by_order(screen)
    end

    def next_by_order(screen)
      index = @screens.index(screen)
      return nil unless index

      @screens[index + 1].to_h["id"]
    end

    def field_id_for(screen)
      screen["field_id"].presence || screen["id"]
    end

    def evaluate_flags(answers:, calculations:)
      rules = Array(@schema["eligibility_rules"])
      return [] if rules.empty?

      result = []
      checker = evaluator(answers: answers, calculations: calculations, flags: @session.flags)

      rules.each do |raw_rule|
        rule = raw_rule.to_h.deep_stringify_keys
        condition = rule["if"].to_s
        next if condition.blank?
        next unless checker.evaluate(condition)

        result << (rule["rule"].presence || rule["action"].presence || "rule_matched")
      end

      result.uniq
    end

    def decorated_screen(screen)
      return nil unless screen

      payload = screen.deep_dup
      payload["requires_auth"] = screen_requires_auth?(screen)
      payload["requires_payment"] = screen_requires_payment?(screen)
      payload["blocking_gate"] = blocking_gate_for(screen)

      payload["fields"] = decorate_fields(payload["fields"]) if payload["fields"].present?

      if %w[single_select multi_select autocomplete].include?(payload["type"].to_s)
        payload["options"] = resolved_options_for(payload)
      end

      payload
    end

    def decorate_fields(raw_fields)
      Array(raw_fields).filter_map do |entry|
        if entry.is_a?(Array)
          nested = decorate_fields(entry)
          nested if nested.any?
        else
          field = entry.to_h.deep_stringify_keys
          next unless field_visible?(field)

          if field["type"].to_s == "medication_details_group"
            field["fields"] = decorate_fields(field["fields"])
            next field
          end

          if %w[single_select multi_select autocomplete].include?(field["type"].to_s)
            field["options"] = resolved_options_for(field)
          end

          field
        end
      end
    end

    def field_visible?(field)
      condition = field.dig("conditional_display", "show_if").presence || field["show_if"].presence
      return true if condition.blank?

      evaluator(answers: @session.answers, calculations: @session.calculations, flags: @session.flags).evaluate(condition)
    end

    def resolved_options_for(field)
      conditional = field["conditional_options"].to_h.deep_stringify_keys
      base_options = Array(field["options"]).map { |option| option.to_h.deep_stringify_keys }
      return base_options if conditional.blank?

      based_on_key = conditional["based_on"].to_s
      return base_options if based_on_key.blank?

      lookup = lookup_answer(based_on_key, @session.answers)
      options_map = conditional["options_map"].to_h.deep_stringify_keys
      mapped = options_map[lookup.to_s]

      Array(mapped.presence || base_options).map { |option| option.to_h.deep_stringify_keys }
    end

    def lookup_answer(key, answers)
      answer_hash = answers.to_h.deep_stringify_keys
      return answer_hash[key] if answer_hash.key?(key)

      AiPipeline::JsonResolver.fetch(answer_hash, key)
    end

    def lookup_any_answer(answers, *keys)
      keys.each do |key|
        value = lookup_answer(key, answers)
        return value if value.present?
      end

      nil
    end

    def catalog_payload
      answers = @session.answers
      selected_package_id = lookup_any_answer(answers, "package_id", "selected_package_id", "selected_plan_id")
      state_code = lookup_any_answer(answers, "home_state", "state", "demographics.state", "address.state")

      @catalog_assignments.catalog_payload(
        state_code: state_code,
        selected_package_id: selected_package_id
      )
    end

    def evaluator(answers:, calculations:, flags:)
      ConditionEvaluator.new(answers: answers, calculations: calculations, flags: flags)
    end

    def normalize_hash_payload(value)
      case value
      when ActionController::Parameters
        value.to_unsafe_h.deep_stringify_keys
      else
        value.to_h.deep_stringify_keys
      end
    rescue StandardError
      {}
    end

    def append_audit_event!(event:, data: {})
      metadata = @session.metadata.to_h.deep_stringify_keys
      trail = metadata.fetch("audit_trail", {}).to_h.deep_stringify_keys
      events = Array(trail["events"]).map { |entry| entry.to_h.deep_stringify_keys }
      timestamp = Time.current.iso8601

      events << {
        "event" => event.to_s,
        "occurred_at" => timestamp,
        "data" => scrub_sensitive_values(data.to_h.deep_stringify_keys)
      }

      trail["events"] = events
      trail["event_count"] = events.size
      trail["last_event_at"] = timestamp
      metadata["audit_trail"] = trail
      @session.metadata = metadata
    end

    def audit_events
      metadata = @session.metadata.to_h.deep_stringify_keys
      trail = metadata.fetch("audit_trail", {}).to_h
      Array(trail["events"])
    end

    def audit_event_recorded?(event_name)
      audit_events.any? { |entry| entry.to_h["event"].to_s == event_name.to_s }
    end

    def scrub_sensitive_values(value)
      case value
      when Hash
        value.each_with_object({}) do |(key, entry), result|
          normalized_key = key.to_s
          result[normalized_key] = if normalized_key.match?(SENSITIVE_AUDIT_KEY_REGEX)
                                     "[REDACTED]"
                                   else
                                     scrub_sensitive_values(entry)
                                   end
        end
      when Array
        value.map { |entry| scrub_sensitive_values(entry) }
      else
        value
      end
    end
  end
end
