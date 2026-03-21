require "digest"

module PharmacyDispatch
  class Submitter
    def self.call(order:, force: false)
      new(order:, force:).call
    end

    def initialize(order:, force: false)
      @order = order
      @force = force
    end

    def call
      raise ArgumentError, "Order has no pharmacy" unless order.pharmacy

      idempotency_key = build_idempotency_key
      existing = OrderDispatch.find_by(order_id: order.id, idempotency_key: idempotency_key)

      if existing && !@force && existing.status.in?(["submitted", "accepted"])
        return existing
      end

      dispatch = existing || order.order_dispatches.build(pharmacy: order.pharmacy, idempotency_key: idempotency_key)
      dispatch.status = "pending"
      dispatch.attempt_count = dispatch.attempt_count.to_i + 1
      dispatch.last_attempt_at = Time.current

      payload = build_payload
      dispatch.request_payload = payload
      dispatch.save!

      provider = PharmacyDispatch::Router.provider_for(pharmacy: order.pharmacy)
      provider_result = provider.submit(order: order, payload: payload, idempotency_key: idempotency_key)
      handle_provider_result(dispatch: dispatch, result: provider_result)

      dispatch
    rescue RetryableError
      raise
    rescue StandardError => e
      raise RetryableError, e.message
    end

    private

    attr_reader :order

    def build_idempotency_key
      return "force-#{SecureRandom.uuid}" if @force

      item_hash = Digest::SHA256.hexdigest(order.order_items.order(:id).map do |item|
        [item.id, item.title_snapshot, item.quantity, item.total_cents]
      end.to_json)

      Digest::SHA256.hexdigest("order:#{order.id}:#{order.total_cents}:#{item_hash}")
    end

    def build_payload
      {
        order_id: order.id,
        patient: {
          id: order.patient.id,
          email: order.patient.email,
          phone: order.patient.phone
        },
        address: primary_address_payload,
        totals: {
          currency: order.currency,
          subtotal_cents: order.subtotal_cents,
          discount_cents: order.discount_cents,
          shipping_cents: order.shipping_cents,
          tax_cents: order.tax_cents,
          total_cents: order.total_cents
        },
        items: order.order_items.order(created_at: :asc).map do |item|
          {
            order_item_id: item.id,
            item_type: item.item_type,
            title: item.title_snapshot,
            sku: item.sku_snapshot,
            quantity: item.quantity,
            unit_price_cents: item.unit_price_cents,
            total_cents: item.total_cents,
            medication_id: item.medication_id,
            package_id: item.package_id,
            is_primary: item.is_primary,
            metadata: item.metadata
          }
        end,
        metadata: order.metadata
      }
    end

    def primary_address_payload
      address = order.patient.patient_addresses.find_by(is_primary: true, active: true)
      return {} unless address

      {
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        state_code: address.state_code,
        postal_code: address.postal_code,
        country_code: address.country_code
      }
    end

    def handle_provider_result(dispatch:, result:)
      if result.fetch(:success)
        dispatch.update!(
          status: result.fetch(:status, "accepted"),
          external_order_id: result[:external_order_id],
          response_payload: result.fetch(:response_payload, {}),
          dispatched_at: Time.current,
          last_error: nil
        )
        order.update!(
          status: "submitted_to_pharmacy",
          fulfillment_status: result[:status] == "accepted" ? "accepted" : "pending"
        )
      else
        failure_message = result[:error].presence || "Dispatch failed"
        dispatch.update!(
          status: "failed",
          response_payload: result.fetch(:response_payload, {}),
          last_error: failure_message.truncate(500)
        )
        raise RetryableError, failure_message
      end
    end
  end
end
