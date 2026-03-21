module Api
  module V1
    module Portfolio
      class FormSessionPaymentsController < FormSessionsBaseController
        before_action :set_intake_form_session

        def setup_intent
          patient = ensure_patient_for_payment
          return if performed? || patient.blank?

          stripe = Integrations::Stripe::Client.new
          setup_intent = stripe.create_setup_intent(patient)

          @intake_form_session.mark_gate!(
            :payment,
            setup_intent_id: setup_intent[:setup_intent_id],
            customer_id: setup_intent[:customer_id]
          )
          @intake_form_session.last_activity_at = Time.current
          @intake_form_session.save!

          render_success(data: {
            setup_intent: setup_intent,
            session: {
              id: @intake_form_session.id,
              status: @intake_form_session.status,
              gate_state: @intake_form_session.gate_state
            }
          })
        rescue StandardError => e
          render_error(message: e.message, status: :unprocessable_entity, code: "payment_setup_error")
        end

        def confirm
          patient = ensure_patient_for_payment
          return if performed? || patient.blank?

          setup_intent_id = payment_confirm_params[:setup_intent_id].presence ||
                            @intake_form_session.gate_state_for(:payment)["setup_intent_id"].to_s
          if setup_intent_id.blank?
            return render_error(message: "setup_intent_id is required", status: :unprocessable_entity, code: "missing_setup_intent")
          end

          stripe = Integrations::Stripe::Client.new
          setup_intent = stripe.retrieve_setup_intent(setup_intent_id)
          unless setup_intent["status"] == "succeeded"
            return render_error(
              message: "Card setup is incomplete. Please finish payment setup first.",
              status: :unprocessable_entity,
              code: "payment_incomplete"
            )
          end

          customer_id = setup_intent["customer"].to_s
          payment_method_id = setup_intent["payment_method"].to_s
          if customer_id.blank? || payment_method_id.blank?
            return render_error(message: "Invalid setup intent payload", status: :unprocessable_entity, code: "invalid_setup_intent")
          end

          if patient.stripe_customer_id.present? && patient.stripe_customer_id != customer_id
            return render_error(
              message: "Setup intent customer does not match patient",
              status: :unprocessable_entity,
              code: "customer_mismatch"
            )
          end

          patient.update!(
            stripe_customer_id: customer_id,
            stripe_default_payment_method_id: payment_method_id
          )

          payload = FormBuilder::SessionEngine.new(@intake_form_session).mark_payment_completed!(
            setup_intent_id: setup_intent_id,
            payment_method_id: payment_method_id
          )

          render_success(data: payload)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to save payment state", details: e.record.errors.full_messages)
        rescue StandardError => e
          render_error(message: e.message, status: :unprocessable_entity, code: "payment_confirm_error")
        end

        private

        def ensure_patient_for_payment
          patient = @intake_form_session.patient || current_patient_from_bearer_token
          unless patient
            render_error(
              message: "Authentication is required before payment",
              status: :unauthorized,
              code: "patient_auth_required"
            )
            return nil
          end

          if @intake_form_session.patient_id.blank?
            @intake_form_session.patient = patient
            @intake_form_session.mark_gate!(
              :auth,
              completed_at: Time.current.iso8601,
              patient_id: patient.id
            )
          end

          patient
        end

        def payment_confirm_params
          params.fetch(:payment, {}).permit(:setup_intent_id)
        rescue StandardError
          ActionController::Parameters.new.permit
        end
      end
    end
  end
end
