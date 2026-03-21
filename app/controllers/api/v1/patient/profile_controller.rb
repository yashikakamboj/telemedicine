module Api
  module V1
    module Patient
      class ProfileController < BaseController
        def show
          render_success(data: serialize_patient(current_patient))
        end

        def update
          if current_patient.update(profile_params)
            render_success(data: serialize_patient(current_patient))
          else
            render_error(message: "Unable to update profile", details: current_patient.errors.full_messages)
          end
        end

        private

        def profile_params
          params.require(:patient).permit(
            :email,
            :phone,
            :date_of_birth,
            :sex_at_birth,
            :status,
            profile_data: {},
            preferences: {}
          )
        end

        def serialize_patient(patient)
          {
            id: patient.id,
            email: patient.email,
            phone: patient.phone,
            date_of_birth: patient.date_of_birth,
            sex_at_birth: patient.sex_at_birth,
            status: patient.status,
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
            end
          }
        end
      end
    end
  end
end
