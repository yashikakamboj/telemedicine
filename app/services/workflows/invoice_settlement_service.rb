module Workflows
  class InvoiceSettlementService
    Result = Struct.new(:invoice, :subscription, :order, keyword_init: true)

    def self.call(invoice)
      new(invoice).call
    end

    def initialize(invoice)
      @invoice = invoice
    end

    def call
      raise ArgumentError, "Invoice is not paid" unless @invoice.status_paid?

      existing_order = @invoice.order
      existing_subscription = @invoice.subscription
      return Result.new(invoice: @invoice, order: existing_order, subscription: existing_subscription) if @invoice.fulfilled_at.present?

      form_request = @invoice.form_request
      raise ArgumentError, "Invoice has no form_request source" unless form_request

      Invoice.transaction do
        subscription = create_subscription(form_request)
        order = create_order(form_request, subscription)

        @invoice.update!(
          subscription_id: subscription.id,
          order_id: order.id,
          fulfilled_at: Time.current,
          processor_payload: (@invoice.processor_payload || {}).merge(
            workflow: {
              settled_at: Time.current,
              subscription_id: subscription.id,
              order_id: order.id
            }
          )
        )

        PharmacyDispatchJob.perform_later(order.id) if order.pharmacy_id.present?

        Result.new(invoice: @invoice.reload, subscription: subscription, order: order)
      end
    end

    private

    def create_subscription(form_request)
      duration = [form_request.duration_months.to_i, 1].max
      subscription = Subscription.create!(
        patient_id: form_request.patient_id,
        package_id: form_request.package_id,
        status: "active",
        start_at: Time.current,
        next_billing_at: Time.current + duration.months,
        metadata: {
          source: "invoice_settlement",
          form_request_id: form_request.id,
          duration_months: duration
        }
      )

      if form_request.package_id.present?
        subscription.subscription_items.create!(
          package_id: form_request.package_id,
          item_type: "package",
          is_primary: true,
          quantity: duration,
          unit_price_cents: form_request.package&.base_price_cents.to_i,
          interval_unit: "month",
          interval_count: duration,
          metadata: {}
        )
      end

      upsells(form_request).each do |item|
        subscription.subscription_items.create!(
          package_id: item["package_id"],
          medication_id: item["medication_id"],
          item_type: item["item_type"].presence || "addon",
          is_primary: false,
          quantity: [item["quantity"].to_i, 1].max,
          unit_price_cents: item["unit_price_cents"].to_i,
          interval_unit: "month",
          interval_count: 1,
          metadata: item.except("package_id", "medication_id", "item_type", "quantity", "unit_price_cents")
        )
      end

      subscription
    end

    def create_order(form_request, subscription)
      quote = Billing::FormRequestQuote.call(form_request)
      order = Order.create!(
        patient_id: form_request.patient_id,
        form_request_id: form_request.id,
        subscription_id: subscription.id,
        pharmacy_id: form_request.pharmacy_id,
        status: "placed",
        fulfillment_status: "pending",
        currency: @invoice.currency,
        subtotal_cents: quote.subtotal_cents,
        discount_cents: quote.discount_cents,
        tax_cents: quote.tax_cents,
        shipping_cents: quote.shipping_cents,
        total_cents: @invoice.amount_paid_cents,
        placed_at: Time.current,
        metadata: {
          source: "invoice_settlement",
          invoice_id: @invoice.id,
          duration_months: form_request.duration_months,
          selected_medication_id: form_request.selected_medication_id
        }
      )

      if form_request.package_id.present?
        order.order_items.create!(
          package_id: form_request.package_id,
          medication_id: form_request.selected_medication_id,
          item_type: "package",
          is_primary: true,
          title_snapshot: form_request.package&.name || "Main package",
          sku_snapshot: nil,
          quantity: [form_request.duration_months.to_i, 1].max,
          unit_price_cents: form_request.package&.base_price_cents.to_i,
          discount_cents: 0,
          total_cents: (form_request.package&.base_price_cents.to_i * [form_request.duration_months.to_i, 1].max),
          metadata: {}
        )
      end

      upsells(form_request).each do |item|
        qty = [item["quantity"].to_i, 1].max
        unit = item["unit_price_cents"].to_i
        order.order_items.create!(
          package_id: item["package_id"],
          medication_id: item["medication_id"],
          item_type: item["item_type"].presence || "addon",
          is_primary: false,
          title_snapshot: item["title"].presence || "Upsell",
          sku_snapshot: item["sku"],
          quantity: qty,
          unit_price_cents: unit,
          discount_cents: 0,
          total_cents: qty * unit,
          metadata: item.except("package_id", "medication_id", "item_type", "title", "sku", "quantity", "unit_price_cents")
        )
      end

      order
    end

    def upsells(form_request)
      data = form_request.form_data.is_a?(Hash) ? form_request.form_data : {}
      arr = data["upsell_items"]
      arr.is_a?(Array) ? arr : []
    end
  end
end
