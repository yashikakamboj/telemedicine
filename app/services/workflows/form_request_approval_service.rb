module Workflows
  class FormRequestApprovalService
    def self.call(form_request:, reviewer:, notes: nil)
      new(form_request:, reviewer:, notes:).call
    end

    def initialize(form_request:, reviewer:, notes: nil)
      @form_request = form_request
      @reviewer = reviewer
      @notes = notes
    end

    def call
      existing = Invoice.where(form_request_id: @form_request.id).where(status: %w[open pending paid]).order(created_at: :desc).first
      return existing if existing

      quote = Billing::FormRequestQuote.call(@form_request)

      Invoice.transaction do
        @form_request.update!(
          status: "approved",
          reviewed_at: Time.current,
          reviewed_by_user_id: @reviewer.id,
          clinical_notes: [@form_request.clinical_notes, @notes].compact.join("\n").strip
        )

        Invoice.create!(
          patient_id: @form_request.patient_id,
          form_request_id: @form_request.id,
          number: generate_invoice_number,
          status: "open",
          currency: "usd",
          amount_due_cents: quote.total_cents,
          amount_paid_cents: 0,
          refunded_cents: 0,
          billing_snapshot: {
            quote: {
              subtotal_cents: quote.subtotal_cents,
              discount_cents: quote.discount_cents,
              tax_cents: quote.tax_cents,
              shipping_cents: quote.shipping_cents,
              total_cents: quote.total_cents,
              line_items: quote.line_items
            }
          },
          processor_payload: {
            payment_state: "awaiting_payment",
            source: "form_request_approval"
          }
        )
      end
    end

    private

    def generate_invoice_number
      "INV-#{Time.current.strftime('%Y%m%d')}-#{SecureRandom.hex(3).upcase}"
    end
  end
end
