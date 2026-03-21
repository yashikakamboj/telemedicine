module Api
  module V1
    module Patient
      class InvoicesController < BaseController
        def index
          records, meta = paginate(current_patient.invoices.order(created_at: :desc))
          render_success(data: records.map { |invoice| serialize_invoice(invoice) }, meta: meta)
        end

        def show
          invoice = current_patient.invoices.find(params[:id])
          render_success(data: serialize_invoice(invoice, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Invoice not found", status: :not_found)
        end

        def pay
          invoice = current_patient.invoices.find(params[:id])
          return render_error(message: "Invoice is already paid", status: :unprocessable_entity) if invoice.status_paid?

          payment_method_id = params[:payment_method_id].presence
          if payment_method_id.present?
            current_patient.update!(stripe_default_payment_method_id: payment_method_id)
          end

          stripe = Integrations::Stripe::Client.new
          result = stripe.create_and_confirm_payment_intent(invoice: invoice, patient: current_patient)

          if result[:success]
            invoice.update!(
              status: "paid",
              amount_paid_cents: invoice.amount_due_cents,
              paid_at: Time.current,
              external_processor_id: result[:payment_intent_id],
              processor_payload: (invoice.processor_payload || {}).merge(
                payment_intent_id: result[:payment_intent_id],
                payment_status: result[:status],
                payment_response: result[:response]
              )
            )

            settlement = Workflows::InvoiceSettlementService.call(invoice)
            return render_success(data: {
              invoice: serialize_invoice(settlement.invoice, detailed: true),
              order_id: settlement.order&.id,
              subscription_id: settlement.subscription&.id
            })
          end

          invoice.update!(
            status: result[:status].to_s == "requires_action" ? "pending" : "failed",
            external_processor_id: result[:payment_intent_id],
            processor_payload: (invoice.processor_payload || {}).merge(
              payment_intent_id: result[:payment_intent_id],
              payment_status: result[:status],
              payment_response: result[:response],
              payment_error: result[:error]
            )
          )

          render_error(
            message: "Payment could not be completed",
            status: :payment_required,
            code: "payment_failed",
            details: [{
              payment_intent_id: result[:payment_intent_id],
              status: result[:status],
              client_secret: result[:client_secret],
              error: result[:error]
            }]
          )
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Invoice not found", status: :not_found)
        rescue StandardError => e
          render_error(message: "Unable to process payment", details: [e.message])
        end

        private

        def serialize_invoice(invoice, detailed: false)
          data = {
            id: invoice.id,
            number: invoice.number,
            status: invoice.status,
            currency: invoice.currency,
            amount_due_cents: invoice.amount_due_cents,
            amount_paid_cents: invoice.amount_paid_cents,
            due_at: invoice.due_at,
            paid_at: invoice.paid_at,
            created_at: invoice.created_at
          }
          return data unless detailed

          data.merge(
            order_id: invoice.order_id,
            subscription_id: invoice.subscription_id,
            form_request_id: invoice.form_request_id,
            billing_snapshot: invoice.billing_snapshot,
            processor_payload: invoice.processor_payload
          )
        end
      end
    end
  end
end
