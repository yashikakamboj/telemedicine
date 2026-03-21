module Api
  module V1
    module Portfolio
      class FormSessionAuthController < FormSessionsBaseController
        before_action :set_intake_form_session

        def upsert
          patient = if auth_payload_provided?
            resolve_patient_from_params
          else
            current_patient_from_bearer_token
          end

          if patient.blank?
            return if performed?

            return render_error(
              message: "Authentication credentials are required",
              status: :unprocessable_entity,
              code: "missing_auth_payload"
            )
          end

          engine = FormBuilder::SessionEngine.new(@intake_form_session)
          payload = engine.mark_auth_completed!(patient: patient)

          render_success(data: payload.merge(
            auth: {
              token_type: "Bearer",
              token: Auth::TokenService.issue_for_patient(patient),
              patient: serialized_patient_data(patient)
            }
          ))
        rescue FormBuilder::Error => e
          render_error(message: e.message, status: :unprocessable_entity, code: "auth_gate_error")
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to authenticate patient", details: e.record.errors.full_messages)
        end

        private

        def resolve_patient_from_params
          auth = auth_params
          email = auth[:email].to_s.downcase.strip
          password = auth[:password].to_s
          mode = auth[:mode].to_s.presence || "auto"

          if email.blank? || password.blank?
            render_error(message: "email and password are required", status: :unprocessable_entity, code: "invalid_auth_payload")
            return nil
          end

          patient = ::Patient.find_by(email: email)

          if mode == "register"
            return register_patient(email: email, password: password, auth: auth, existing_patient: patient)
          end

          if mode == "login"
            return login_patient(email: email, password: password)
          end

          return login_patient(email: email, password: password) if patient&.password_digest.present?

          register_patient(email: email, password: password, auth: auth, existing_patient: patient)
        end

        def login_patient(email:, password:)
          patient = ::Patient.find_by(email: email)
          unless patient&.authenticate(password)
            render_error(message: "Invalid email or password", status: :unauthorized, code: "invalid_credentials")
            return nil
          end

          patient
        end

        def register_patient(email:, password:, auth:, existing_patient: nil)
          patient = existing_patient || ::Patient.new(email: email)
          if patient.persisted? && patient.password_digest.present?
            render_error(message: "Account already exists. Please login.", status: :unprocessable_entity, code: "account_exists")
            return nil
          end

          patient.phone = auth[:phone] if auth[:phone].present?
          patient.status ||= "active"
          patient.password = password
          patient.password_confirmation = auth[:password_confirmation].presence || password
          patient.save!
          patient
        end

        def auth_params
          params.require(:auth).permit(:mode, :email, :phone, :password, :password_confirmation)
        rescue ActionController::ParameterMissing
          ActionController::Parameters.new.permit
        end

        def auth_payload_provided?
          params[:auth].present?
        end

        def serialized_patient_data(patient)
          profile = patient.profile_data.to_h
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
      end
    end
  end
end
