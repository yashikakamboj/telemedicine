module Api
  module V1
    module ThirdParty
      class StripeWebhooksController < BaseController
        def create
          payload = request.raw_post
          signature = request.headers["Stripe-Signature"]

          stripe = Integrations::Stripe::Client.new
          stripe.verify_webhook_signature!(payload: payload, signature_header: signature)

          event = JSON.parse(payload)
          event_type = event["type"].to_s
          object = event.dig("data", "object") || {}

          case event_type
          when "payment_intent.succeeded"
            handle_payment_succeeded(object)
          when "payment_intent.payment_failed"
            handle_payment_failed(object)
          when "setup_intent.succeeded"
            handle_setup_intent_succeeded(object)
          end

          ApiLog.create!(
            kind: "webhook",
            provider: "stripe",
            endpoint: request.path,
            request_id: request.request_id,
            status_code: 200,
            request_payload: event,
            response_payload: { ok: true }
          )

          render json: { received: true }, status: :ok
        rescue StandardError => e
          ApiLog.create!(
            kind: "webhook",
            provider: "stripe",
            endpoint: request.path,
            request_id: request.request_id,
            status_code: 400,
            request_payload: { raw: request.raw_post.to_s.truncate(8000) },
            response_payload: { error: e.message }
          ) rescue nil

          render json: { received: false, error: e.message }, status: :bad_request
        end

        private

        def handle_payment_succeeded(object)
          payment_intent_id = object["id"]
          invoice = Invoice.find_by(external_processor_id: payment_intent_id) ||
                    Invoice.where("processor_payload ->> 'payment_intent_id' = ?", payment_intent_id).first
          return unless invoice
          return if invoice.status_paid?

          invoice.update!(
            status: "paid",
            amount_paid_cents: invoice.amount_due_cents,
            paid_at: Time.current,
            external_processor_id: payment_intent_id,
            processor_payload: (invoice.processor_payload || {}).merge(
              payment_intent_id: payment_intent_id,
              payment_status: object["status"],
              webhook_synced_at: Time.current
            )
          )

          Workflows::InvoiceSettlementService.call(invoice)
        end

        def handle_payment_failed(object)
          payment_intent_id = object["id"]
          invoice = Invoice.find_by(external_processor_id: payment_intent_id) ||
                    Invoice.where("processor_payload ->> 'payment_intent_id' = ?", payment_intent_id).first
          return unless invoice
          return if invoice.status_paid?

          invoice.update!(
            status: "failed",
            external_processor_id: payment_intent_id,
            processor_payload: (invoice.processor_payload || {}).merge(
              payment_intent_id: payment_intent_id,
              payment_status: object["status"],
              payment_error: object.dig("last_payment_error", "message")
            )
          )
        end

        def handle_setup_intent_succeeded(object)
          customer_id = object["customer"]
          payment_method_id = object["payment_method"]
          return if customer_id.blank?

          patient = ::Patient.find_by(stripe_customer_id: customer_id)
          return unless patient

          patient.update!(stripe_default_payment_method_id: payment_method_id) if payment_method_id.present?
        end
      end
    end
  end
end
