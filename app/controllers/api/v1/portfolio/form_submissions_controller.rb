module Api
  module V1
    module Portfolio
      class FormSubmissionsController < BaseController
        def create
          patient = resolve_patient_for_submission!
          form_request = create_form_request!(patient)
          AiPipelineJob.perform_later("FormRequest", form_request.id)

          ApiLog.create!(
            kind: "api",
            provider: "portfolio",
            endpoint: request.path,
            request_id: request.request_id,
            status_code: 201,
            request_payload: submission_params.to_h,
            response_payload: { form_request_id: form_request.id }
          )

          render_success(data: {
            patient_id: patient.id,
            form_request_id: form_request.id,
            status: form_request.status,
            auth: {
              logged_in: true,
              token_type: "Bearer",
              token: Auth::TokenService.issue_for_patient(patient)
            }
          }, status: :created)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to submit intake", details: e.record.errors.full_messages)
        rescue ArgumentError => e
          render_error(message: e.message, status: :unprocessable_entity, code: "invalid_intake_auth")
        rescue Auth::TokenService::Error => e
          render_error(message: e.message, status: :unauthorized, code: "invalid_token")
        end

        private

        def submission_params
          params.require(:intake).permit(
            :email,
            :phone,
            :password,
            :password_confirmation,
            :medication_id,
            :package_id,
            :pharmacy_id,
            :duration_months,
            :setup_intent_id,
            :state_code,
            profile_data: {},
            form_data: {},
            upsell_items: %i[
              package_id
              medication_id
              item_type
              title
              sku
              quantity
              unit_price_cents
            ]
          )
        end

        def resolve_patient_for_submission!
          token = Auth::BearerToken.from_request(request)
          payload = token.present? ? Auth::TokenService.verify!(token) : nil

          if payload.present? && payload["type"] == "patient"
            patient = ::Patient.find_by(id: payload["sub"])
            raise ArgumentError, "Invalid patient token" unless patient

            if submission_params[:email].present? && submission_params[:email].to_s.downcase.strip != patient.email.to_s.downcase.strip
              raise ArgumentError, "Submitted email does not match signed-in patient"
            end

            apply_profile_updates(patient)
            ensure_setup_intent_verified!(patient)
            patient.save!
            return patient
          end

          email = submission_params[:email].to_s.downcase.strip
          raise ArgumentError, "Email is required" if email.blank?

          password = submission_params[:password].to_s
          if password.blank?
            raise ArgumentError, "Sign in or sign up is required before form submission"
          end

          patient = ::Patient.find_or_initialize_by(email: email)
          if patient.persisted? && patient.password_digest.present? && !patient.authenticate(password)
            raise ArgumentError, "Invalid login credentials"
          end

          if patient.password_digest.blank?
            patient.password = password
            patient.password_confirmation = submission_params[:password_confirmation].presence || password
          end

          patient.status ||= "active"
          apply_profile_updates(patient)
          ensure_setup_intent_verified!(patient)
          patient.save!
          patient
        end

        def apply_profile_updates(patient)
          patient.phone = submission_params[:phone] if submission_params[:phone].present?
          patient.profile_data = (patient.profile_data || {}).merge(submission_params[:profile_data] || {})
        end

        def ensure_setup_intent_verified!(patient)
          setup_intent_id = submission_params[:setup_intent_id].to_s
          raise ArgumentError, "setup_intent_id is required for intake submission" if setup_intent_id.blank?

          stripe = Integrations::Stripe::Client.new
          setup_intent = stripe.retrieve_setup_intent(setup_intent_id)
          unless setup_intent["status"] == "succeeded"
            raise ArgumentError, "Card setup is incomplete. Please complete card setup before submitting."
          end

          customer_id = setup_intent["customer"].to_s
          payment_method_id = setup_intent["payment_method"].to_s
          raise ArgumentError, "Invalid setup intent customer" if customer_id.blank?
          raise ArgumentError, "Invalid setup intent payment method" if payment_method_id.blank?

          if patient.stripe_customer_id.present? && patient.stripe_customer_id != customer_id
            raise ArgumentError, "Setup intent customer does not match patient"
          end

          patient.stripe_customer_id = customer_id
          patient.stripe_default_payment_method_id = payment_method_id
        end

        def create_form_request!(patient)
          raise ArgumentError, "package_id is required" if submission_params[:package_id].blank?
          raise ArgumentError, "medication_id is required" if submission_params[:medication_id].blank?

          duration = [submission_params[:duration_months].to_i, 1].max
          form_payload = (submission_params[:form_data] || {}).to_h
          form_payload["selected_medication_id"] = submission_params[:medication_id] if submission_params[:medication_id].present?
          form_payload["selected_package_id"] = submission_params[:package_id] if submission_params[:package_id].present?
          form_payload["duration_months"] = duration
          form_payload["upsell_items"] = (submission_params[:upsell_items] || []).map(&:to_h)
          form_payload["state_code"] = submission_params[:state_code].to_s.upcase if submission_params[:state_code].present?
          form_payload["payment"] = {
            "setup_intent_id" => submission_params[:setup_intent_id],
            "payment_method_id" => patient.stripe_default_payment_method_id
          }

          patient.form_requests.create!(
            request_type: "initial",
            status: "pending",
            submitted_at: Time.current,
            package_id: submission_params[:package_id],
            pharmacy_id: submission_params[:pharmacy_id],
            selected_medication_id: submission_params[:medication_id],
            duration_months: duration,
            form_data: form_payload
          ).tap do |form_request|
            Patients::InitialWeightRecorder.call(
              patient: patient,
              form_data: form_request.form_data,
              logged_on: form_request.submitted_at || Time.current,
              source: "initial_submission"
            )
          end
        end
      end
    end
  end
end
