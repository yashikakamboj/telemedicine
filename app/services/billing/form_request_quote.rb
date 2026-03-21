module Billing
  class FormRequestQuote
    Result = Struct.new(:subtotal_cents, :discount_cents, :tax_cents, :shipping_cents, :total_cents, :line_items, keyword_init: true)

    def self.call(form_request)
      new(form_request).call
    end

    def initialize(form_request)
      @form_request = form_request
    end

    def call
      duration = [@form_request.duration_months.to_i, 1].max
      package_price = @form_request.package&.base_price_cents.to_i
      package_total = package_price * duration

      line_items = []
      if @form_request.package.present?
        line_items << {
          kind: "package",
          package_id: @form_request.package_id,
          title: @form_request.package.name,
          quantity: duration,
          unit_price_cents: package_price,
          total_cents: package_total,
          is_primary: true
        }
      end

      upsell_total = 0
      upsells.each do |item|
        qty = [item["quantity"].to_i, 1].max
        unit = item["unit_price_cents"].to_i
        total = qty * unit
        upsell_total += total

        line_items << {
          kind: item["item_type"].presence || "addon",
          title: item["title"].presence || "Upsell",
          package_id: item["package_id"],
          medication_id: item["medication_id"],
          quantity: qty,
          unit_price_cents: unit,
          total_cents: total,
          is_primary: false
        }
      end

      subtotal = package_total + upsell_total
      discount = 0
      tax = 0
      shipping = 0

      Result.new(
        subtotal_cents: subtotal,
        discount_cents: discount,
        tax_cents: tax,
        shipping_cents: shipping,
        total_cents: [subtotal - discount + tax + shipping, 0].max,
        line_items: line_items
      )
    end

    private

    def upsells
      raw = @form_request.form_data.is_a?(Hash) ? @form_request.form_data["upsell_items"] : nil
      raw.is_a?(Array) ? raw : []
    end
  end
end
