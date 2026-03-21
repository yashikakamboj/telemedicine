module Api
  module V1
    module Patient
      class AuthController < BaseController
        skip_before_action :authenticate_patient!, only: %i[login register]

        def register
          patient = ::Patient.new(register_params)
          patient.email = patient.email.to_s.downcase.strip
          patient.status ||= "active"

          if patient.save
            token = Auth::TokenService.issue_for_patient(patient)
            return render_success(data: {
              token: token,
              token_type: "Bearer",
              patient: serialize_patient(patient)
            }, status: :created)
          end

          render_error(message: "Unable to register patient", details: patient.errors.full_messages)
        end

        def login
          patient = ::Patient.find_by(email: login_params[:email].to_s.downcase.strip)
          unless patient&.authenticate(login_params[:password].to_s)
            return render_error(message: "Invalid email or password", status: :unauthorized, code: "invalid_credentials")
          end

          token = Auth::TokenService.issue_for_patient(patient)
          render_success(data: {
            token: token,
            token_type: "Bearer",
            patient: serialize_patient(patient)
          })
        end

        def me
          render_success(data: { patient: serialize_patient(current_patient) })
        end

        private

        def register_params
          params.require(:patient).permit(
            :email,
            :phone,
            :date_of_birth,
            :sex_at_birth,
            :password,
            :password_confirmation,
            profile_data: {},
            preferences: {}
          )
        end

        def login_params
          params.require(:auth).permit(:email, :password)
        end

        def serialize_patient(patient)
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
            date_of_birth: patient.date_of_birth,
            sex_at_birth: patient.sex_at_birth,
            name: profile["name"].to_s.strip.presence || full_name.presence || merged_name.presence,
            first_name: first_name.presence,
            last_name: last_name.presence,
            full_name: full_name.presence,
            avatar_url: profile["avatar_url"],
            profile_picture_url: profile["profile_picture_url"]
          }
        end
      end
    end
  end
end
