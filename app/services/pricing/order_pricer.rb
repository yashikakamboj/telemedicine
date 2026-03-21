module Pricing
  class OrderPricer
    Result = Struct.new(:subtotal_cents, :discount_cents, :shipping_cents, :tax_cents, :total_cents, :breakdown, keyword_init: true)

    def self.call(order:, discount_code: nil, state_code: nil)
      new(order:, discount_code:, state_code:).call
    end

    def initialize(order:, discount_code:, state_code:)
      @order = order
      @discount_code = discount_code.to_s.strip.upcase.presence
      @state_code = state_code.to_s.upcase.presence
    end

    def call
      subtotal_cents = calculate_subtotal
      discount_cents = 0
      shipping_cents = 0
      tax_cents = 0
      breakdown = []

      package_discount = apply_auto_package_discounts(subtotal_cents, breakdown)
      discount_cents += package_discount

      promo_discount = apply_promo_discount(subtotal_cents - discount_cents, breakdown)
      discount_cents += promo_discount

      rule_result = apply_pricing_rules(subtotal_cents:, discount_cents:, shipping_cents:, tax_cents:, breakdown:)
      discount_cents = rule_result[:discount_cents]
      shipping_cents = rule_result[:shipping_cents]
      tax_cents = rule_result[:tax_cents]

      total_cents = [subtotal_cents - discount_cents + shipping_cents + tax_cents, 0].max

      @order.update!(
        subtotal_cents: subtotal_cents,
        discount_cents: discount_cents,
        shipping_cents: shipping_cents,
        tax_cents: tax_cents,
        total_cents: total_cents,
        metadata: (@order.metadata || {}).merge(
          "pricing" => {
            "state_code" => @state_code,
            "discount_code" => @discount_code,
            "breakdown" => breakdown
          }
        )
      )

      Result.new(
        subtotal_cents: subtotal_cents,
        discount_cents: discount_cents,
        shipping_cents: shipping_cents,
        tax_cents: tax_cents,
        total_cents: total_cents,
        breakdown: breakdown
      )
    end

    private

    def calculate_subtotal
      @order.order_items.sum do |item|
        unit = item.unit_price_cents.to_i
        qty = item.quantity.to_i
        [unit * [qty, 1].max, 0].max
      end
    end

    def apply_auto_package_discounts(base_cents, breakdown)
      total_discount = 0

      @order.order_items.includes(package: { package_discounts: :discount }).each do |item|
        next unless item.package

        item_base = [item.quantity.to_i, 1].max * item.unit_price_cents.to_i
        item.package.package_discounts.where(auto_applied: true).order(priority: :asc).each do |package_discount|
          discount = package_discount.discount
          next unless discount&.active?
          next unless discount_applicable_now?(discount)

          amount = compute_discount(discount, item_base)
          next if amount <= 0

          total_discount += amount
          breakdown << {
            source: "package_discount",
            code: discount.code,
            amount_cents: amount,
            package_id: item.package_id,
            order_item_id: item.id
          }
        end
      end

      [total_discount, base_cents].min
    end

    def apply_promo_discount(base_cents, breakdown)
      return 0 unless @discount_code

      discount = Discount.find_by(code: @discount_code, active: true)
      return 0 unless discount
      return 0 unless discount_applicable_now?(discount)

      amount = [compute_discount(discount, base_cents), base_cents].min
      if amount.positive?
        breakdown << {
          source: "promo_code",
          code: discount.code,
          amount_cents: amount
        }
      end

      amount
    end

    def apply_pricing_rules(subtotal_cents:, discount_cents:, shipping_cents:, tax_cents:, breakdown:)
      current_discount = discount_cents
      current_shipping = shipping_cents
      current_tax = tax_cents

      ctx = {
        "state_code" => @state_code,
        "subtotal_cents" => subtotal_cents,
        "discount_cents" => discount_cents,
        "total_items" => @order.order_items.size,
        "package_ids" => @order.order_items.pluck(:package_id).compact.map(&:to_s),
        "medication_ids" => @order.order_items.pluck(:medication_id).compact.map(&:to_s)
      }

      PricingRule.where(active: true).order(priority: :asc).find_each do |rule|
        conditions = rule.conditions || {}
        next unless conditions_match?(ctx, conditions)

        actions = rule.actions.is_a?(Array) ? rule.actions : [rule.actions].compact
        actions.each do |action|
          type = action["type"].to_s
          value = action["value"].to_i

          case type
          when "set_shipping_cents"
            current_shipping = [value, 0].max
          when "add_shipping_cents"
            current_shipping += [value, 0].max
          when "apply_fixed_discount_cents"
            current_discount += [value, 0].max
          when "apply_percent_discount"
            base = [subtotal_cents - current_discount, 0].max
            current_discount += ((base * value) / 100.0).round
          when "set_tax_cents"
            current_tax = [value, 0].max
          end

          breakdown << {
            source: "pricing_rule",
            rule_id: rule.id,
            rule_name: rule.name,
            action: type,
            value: value
          }
        end
      end

      current_discount = [current_discount, subtotal_cents].min

      {
        discount_cents: current_discount,
        shipping_cents: [current_shipping, 0].max,
        tax_cents: [current_tax, 0].max
      }
    end

    def conditions_match?(context, conditions)
      return true if conditions.blank?

      conditions.all? do |key, rule|
        actual = context[key.to_s]
        evaluate_rule(actual, rule)
      end
    end

    def evaluate_rule(actual, rule)
      return actual == rule unless rule.is_a?(Hash)

      rule.all? do |op, expected|
        case op.to_s
        when "eq" then actual == expected
        when "in" then Array(expected).map(&:to_s).include?(actual.to_s)
        when "gte" then actual.to_f >= expected.to_f
        when "lte" then actual.to_f <= expected.to_f
        when "present" then expected ? actual.present? : actual.blank?
        else false
        end
      end
    end

    def compute_discount(discount, base_cents)
      return 0 if base_cents <= 0

      case discount.kind
      when "fixed"
        discount.amount_cents.to_i
      when "percent"
        ((base_cents * discount.percent_value.to_f) / 100.0).round
      else
        0
      end
    end

    def discount_applicable_now?(discount)
      now = Time.current
      starts_ok = discount.starts_at.blank? || discount.starts_at <= now
      ends_ok = discount.ends_at.blank? || discount.ends_at >= now
      starts_ok && ends_ok
    end
  end
end
