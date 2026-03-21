module Orders
  class UpsertService
    def self.create!(payload:, current_user:)
      new(payload:, current_user:).create!
    end

    def self.update!(order:, payload:, current_user:)
      new(payload:, current_user:, order:).update!
    end

    def initialize(payload:, current_user:, order: nil)
      @payload = payload
      @current_user = current_user
      @order = order
    end

    def create!
      ActiveRecord::Base.transaction do
        @order = ::Order.create!(order_attributes_for_create)
        replace_items!(@payload[:items] || [])
        reprice!
        @order.reload
      end
    end

    def update!
      raise ArgumentError, "Order is required for update" unless @order

      ActiveRecord::Base.transaction do
        @order.update!(order_attributes_for_update)
        replace_items!(@payload[:items]) if @payload.key?(:items)
        reprice!
        @order.reload
      end
    end

    private

    def order_attributes_for_create
      {
        patient_id: @payload[:patient_id],
        form_request_id: @payload[:form_request_id],
        follow_up_form_id: @payload[:follow_up_form_id],
        renewal_request_id: @payload[:renewal_request_id],
        subscription_id: @payload[:subscription_id],
        pharmacy_id: @payload[:pharmacy_id],
        status: @payload[:status].presence || "draft",
        fulfillment_status: @payload[:fulfillment_status].presence || "pending",
        currency: @payload[:currency].presence || "usd",
        subtotal_cents: @payload[:subtotal_cents] || 0,
        discount_cents: @payload[:discount_cents] || 0,
        tax_cents: @payload[:tax_cents] || 0,
        shipping_cents: @payload[:shipping_cents] || 0,
        total_cents: @payload[:total_cents] || 0,
        placed_at: @payload[:placed_at],
        metadata: @payload[:metadata] || {},
        created_by_user_id: @current_user.id
      }
    end

    def order_attributes_for_update
      attrs = {}
      attrs[:patient_id] = @payload[:patient_id] if @payload.key?(:patient_id)
      attrs[:form_request_id] = @payload[:form_request_id] if @payload.key?(:form_request_id)
      attrs[:follow_up_form_id] = @payload[:follow_up_form_id] if @payload.key?(:follow_up_form_id)
      attrs[:renewal_request_id] = @payload[:renewal_request_id] if @payload.key?(:renewal_request_id)
      attrs[:subscription_id] = @payload[:subscription_id] if @payload.key?(:subscription_id)
      attrs[:pharmacy_id] = @payload[:pharmacy_id] if @payload.key?(:pharmacy_id)
      attrs[:status] = @payload[:status] if @payload.key?(:status)
      attrs[:fulfillment_status] = @payload[:fulfillment_status] if @payload.key?(:fulfillment_status)
      attrs[:currency] = @payload[:currency] if @payload.key?(:currency)
      attrs[:placed_at] = @payload[:placed_at] if @payload.key?(:placed_at)
      attrs[:metadata] = @payload[:metadata] if @payload.key?(:metadata)
      attrs
    end

    def replace_items!(items)
      @order.order_items.destroy_all
      items.each { |item| @order.order_items.create!(normalized_item_attributes(item)) }
    end

    def normalized_item_attributes(item)
      package = item[:package_id].present? ? ::Package.find_by(id: item[:package_id]) : nil
      medication = item[:medication_id].present? ? ::Medication.find_by(id: item[:medication_id]) : nil

      quantity = [item[:quantity].to_i, 1].max
      unit_price_cents = item[:unit_price_cents].to_i
      discount_cents = [item[:discount_cents].to_i, 0].max

      title = item[:title_snapshot].presence ||
              package&.name ||
              medication&.name ||
              "#{item[:item_type].presence || 'item'} item"

      row_total = (quantity * unit_price_cents) - discount_cents

      {
        package_id: item[:package_id],
        medication_id: item[:medication_id],
        parent_order_item_id: item[:parent_order_item_id],
        item_type: item[:item_type].presence || "addon",
        is_primary: ActiveModel::Type::Boolean.new.cast(item[:is_primary]),
        sku_snapshot: item[:sku_snapshot].presence,
        title_snapshot: title,
        quantity: quantity,
        unit_price_cents: unit_price_cents,
        discount_cents: discount_cents,
        total_cents: [row_total, 0].max,
        metadata: item[:metadata] || {}
      }
    end

    def reprice!
      Pricing::OrderPricer.call(
        order: @order,
        discount_code: @payload[:discount_code],
        state_code: @payload[:state_code]
      )
    end
  end
end
