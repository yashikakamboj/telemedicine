module Api
  module V1
    module Dashboard
      class InvoicesController < BaseController
        EDITABLE_STATUSES = %w[draft open pending].freeze

        def index
          scope = Invoice.includes(:patient, :form_request, :order, :subscription).order(created_at: :desc)
          scope = scope.where(status: params[:status]) if params[:status].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |i| serialize_invoice(i) }, meta: meta)
        end

        def show
          invoice = Invoice.includes(:patient, :form_request, :order, :subscription).find(params[:id])
          render_success(data: serialize_invoice(invoice, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Invoice not found", status: :not_found)
        end

        def update
          invoice = Invoice.find(params[:id])
          unless EDITABLE_STATUSES.include?(invoice.status)
            return render_error(
              message: "Invoice can only be edited while payment is awaiting confirmation",
              status: :unprocessable_entity
            )
          end

          invoice.update!(invoice_update_params)

          record_audit_event(
            action: "dashboard.invoice_updated",
            resource: invoice,
            metadata: {
              status: invoice.status,
              amount_due_cents: invoice.amount_due_cents,
              due_at: invoice.due_at
            }
          )

          render_success(data: serialize_invoice(invoice.reload, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Invoice not found", status: :not_found)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to update invoice", details: e.record.errors.full_messages)
        end

        private

        def invoice_update_params
          params.require(:invoice).permit(
            :status,
            :amount_due_cents,
            :due_at,
            billing_snapshot: {},
            processor_payload: {}
          )
        end

        def serialize_invoice(invoice, detailed: false)
          profile = invoice.patient&.profile_data.to_h || {}
          data = {
            id: invoice.id,
            number: invoice.number,
            status: invoice.status,
            patient_id: invoice.patient_id,
            patient_name: [profile["first_name"], profile["last_name"]].compact.join(" ").strip.presence,
            patient_email: invoice.patient&.email,
            patient_phone: invoice.patient&.phone,
            amount_due_cents: invoice.amount_due_cents,
            amount_paid_cents: invoice.amount_paid_cents,
            refunded_cents: invoice.refunded_cents,
            due_at: invoice.due_at,
            currency: invoice.currency,
            created_at: invoice.created_at,
            paid_at: invoice.paid_at
          }
          return data unless detailed

          data.merge(
            form_request_id: invoice.form_request_id,
            order_id: invoice.order_id,
            subscription_id: invoice.subscription_id,
            external_processor_id: invoice.external_processor_id,
            canceled_at: invoice.canceled_at,
            fulfilled_at: invoice.fulfilled_at,
            billing_snapshot: invoice.billing_snapshot,
            processor_payload: invoice.processor_payload
          )
        end
      end
    end
  end
end
