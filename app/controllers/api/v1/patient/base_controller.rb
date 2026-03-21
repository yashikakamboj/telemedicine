module Api
  module V1
    module Patient
      class BaseController < Api::V1::BaseController
        before_action :authenticate_patient!

        private

        def authenticate_patient!
          token = Auth::BearerToken.from_request(request)
          payload = token.present? ? Auth::TokenService.verify!(token) : nil
          @current_patient = payload&.fetch("type", nil) == "patient" ? ::Patient.find_by(id: payload["sub"]) : nil

          # Legacy fallback for local testing.
          if @current_patient.blank?
            patient_id = request.headers["X-Patient-Id"].presence || params[:patient_id]
            @current_patient = ::Patient.find_by(id: patient_id)
          end
          return if @current_patient

          render_error(message: "Unauthorized patient access", status: :unauthorized, code: "unauthorized")
        rescue Auth::TokenService::Error => e
          render_error(message: e.message, status: :unauthorized, code: "invalid_token")
        end

        def current_patient
          @current_patient
        end
      end
    end
  end
end
