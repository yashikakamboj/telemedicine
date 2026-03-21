module Api
  module V1
    module Portfolio
      class FormSessionsBaseController < BaseController
        private

        def set_intake_form_session
          @intake_form_session = IntakeFormSession.find_by(id: params[:id] || params[:form_session_id])
          unless @intake_form_session
            render_error(message: "Form session not found", status: :not_found, code: "form_session_not_found")
            return
          end

          unless valid_session_token?(@intake_form_session)
            render_error(message: "Invalid form session token", status: :unauthorized, code: "invalid_session_token")
            return
          end

          return if session_patient_access_allowed?(@intake_form_session)

          render_error(message: "Unauthorized form session access", status: :unauthorized, code: "unauthorized")
        end

        def valid_session_token?(session)
          token = supplied_session_token
          token.present? && ActiveSupport::SecurityUtils.secure_compare(token, session.access_token.to_s)
        end

        def supplied_session_token
          request.headers["X-Form-Session-Token"].presence || params[:session_token].presence
        end

        def session_patient_access_allowed?(session)
          return true if session.patient_id.blank?

          token_patient = current_patient_from_bearer_token
          return true if token_patient.blank?

          token_patient.id == session.patient_id
        end

        def current_patient_from_bearer_token
          return @current_patient_from_bearer_token if defined?(@current_patient_from_bearer_token)

          token = Auth::BearerToken.from_request(request)
          payload = token.present? ? Auth::TokenService.verify!(token) : nil
          @current_patient_from_bearer_token = payload&.fetch("type", nil) == "patient" ? ::Patient.find_by(id: payload["sub"]) : nil
        rescue Auth::TokenService::Error
          @current_patient_from_bearer_token = nil
        end
      end
    end
  end
end
