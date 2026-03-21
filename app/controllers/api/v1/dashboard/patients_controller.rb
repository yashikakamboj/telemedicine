module Api
  module V1
    module Dashboard
      class PatientsController < BaseController
        before_action :ensure_manage_access!, only: %i[create update create_weight]
        before_action :set_patient, only: %i[show update create_weight]

        def index
          scope = ::Patient.includes(:patient_addresses, :subscriptions).order(created_at: :desc)
          scope = scope.where(status: params[:status]) if params[:status].present?
          scope = scope.where("email ILIKE ?", "%#{params[:q]}%") if params[:q].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |patient| serialize_patient(patient) }, meta: meta)
        end

        def show
          render_success(data: serialize_patient(@patient, detailed: true))
        end

        def create
          patient = nil
          ActiveRecord::Base.transaction do
            patient = ::Patient.new(patient_attributes)
            patient.password = generated_password if patient.password_digest.blank?
            patient.save!
            upsert_primary_address!(patient, address_attributes)
          end

          record_audit_event(
            action: "dashboard.patient_created",
            resource: patient,
            metadata: { email: patient.email, status: patient.status }
          )

          render_success(data: serialize_patient(patient.reload, detailed: true), status: :created)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to create patient", details: e.record.errors.full_messages)
        end

        def update
          ActiveRecord::Base.transaction do
            @patient.update!(patient_attributes) if patient_attributes.present?
            upsert_primary_address!(@patient, address_attributes) if params[:patient].is_a?(ActionController::Parameters) && params[:patient].key?(:address)
          end

          record_audit_event(
            action: "dashboard.patient_updated",
            resource: @patient,
            metadata: { email: @patient.email, status: @patient.status }
          )

          render_success(data: serialize_patient(@patient.reload, detailed: true))
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to update patient", details: e.record.errors.full_messages)
        end

        def create_weight
          entry = @patient.patient_weight_entries.new(weight_params)
          if entry.save
            record_audit_event(
              action: "dashboard.patient_weight_added",
              resource: @patient,
              metadata: { logged_on: entry.logged_on, weight_lbs: entry.weight_lbs.to_f }
            )
            render_success(data: serialize_weight_entry(entry), status: :created)
          else
            render_error(message: "Unable to save weight entry", details: entry.errors.full_messages)
          end
        end

        private

        def set_patient
          @patient = ::Patient.includes(:patient_addresses, :subscriptions, :tags).find(params[:id])
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Patient not found", status: :not_found)
        end

        def ensure_manage_access!
          require_any_role!("admin", "consultant")
        end

        def serialize_patient(patient, detailed: false)
          profile = patient.profile_data.to_h
          data = {
            id: patient.id,
            email: patient.email,
            phone: patient.phone,
            status: patient.status,
            date_of_birth: patient.date_of_birth,
            first_name: profile["first_name"] || profile[:first_name],
            last_name: profile["last_name"] || profile[:last_name],
            created_at: patient.created_at
          }

          return data unless detailed

          data.merge(
            profile_data: patient.profile_data,
            preferences: patient.preferences,
            addresses: patient.patient_addresses.order(created_at: :asc).map do |address|
              {
                id: address.id,
                address_type: address.address_type,
                line1: address.line1,
                line2: address.line2,
                city: address.city,
                state_code: address.state_code,
                postal_code: address.postal_code,
                country_code: address.country_code,
                is_primary: address.is_primary,
                active: address.active
              }
            end,
            tags: patient.tags.pluck(:name),
            subscriptions: patient.subscriptions.order(created_at: :desc).map do |subscription|
              {
                id: subscription.id,
                status: subscription.status,
                next_billing_at: subscription.next_billing_at
              }
            end,
            weight_entries: patient.patient_weight_entries.order(logged_on: :desc).limit(100).map { |entry| serialize_weight_entry(entry) }
          )
        end

        def patient_attributes
          attrs = patient_params.to_h.deep_symbolize_keys.except(:address)

          phone_number = attrs.delete(:phone_number)
          attrs[:phone] = phone_number if phone_number.present?

          explicit_profile = attrs.delete(:profile_data) || {}
          top_level_profile = {}
          top_level_profile[:first_name] = attrs.delete(:first_name) if attrs.key?(:first_name)
          top_level_profile[:last_name] = attrs.delete(:last_name) if attrs.key?(:last_name)
          profile_data = explicit_profile.deep_merge(top_level_profile)
          if profile_data.present?
            current = (@patient&.profile_data || {}).to_h
            attrs[:profile_data] = current.deep_merge(profile_data.to_h)
          end

          preferences = attrs.delete(:preferences)
          if preferences.present?
            current = (@patient&.preferences || {}).to_h
            attrs[:preferences] = current.deep_merge(preferences.to_h)
          end

          attrs
        end

        def address_attributes
          patient_params[:address]
        end

        def patient_params
          params.require(:patient).permit(
            :email,
            :phone,
            :phone_number,
            :status,
            :date_of_birth,
            :password,
            :password_confirmation,
            :first_name,
            :last_name,
            profile_data: {},
            preferences: {},
            address: %i[
              address_type
              line1
              line2
              city
              state_code
              postal_code
              country_code
            ]
          )
        end

        def upsert_primary_address!(patient, attrs)
          return if attrs.blank?

          primary = patient.patient_addresses.where(is_primary: true, active: true).first || patient.patient_addresses.first
          payload = {
            address_type: attrs[:address_type].presence || "shipping",
            line1: attrs[:line1],
            line2: attrs[:line2],
            city: attrs[:city],
            state_code: attrs[:state_code],
            postal_code: attrs[:postal_code],
            country_code: attrs[:country_code].presence || "US",
            is_primary: true,
            active: true
          }

          if primary
            primary.update!(payload)
          else
            patient.patient_addresses.create!(payload)
          end
        end

        def generated_password
          SecureRandom.alphanumeric(14)
        end

        def weight_params
          params.require(:weight_entry).permit(:logged_on, :weight_lbs, :source, :notes)
        end

        def serialize_weight_entry(entry)
          {
            id: entry.id,
            logged_on: entry.logged_on,
            weight_lbs: entry.weight_lbs.to_f,
            source: entry.source,
            notes: entry.notes,
            created_at: entry.created_at
          }
        end
      end
    end
  end
end
