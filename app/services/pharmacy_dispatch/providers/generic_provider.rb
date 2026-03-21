module PharmacyDispatch
  module Providers
    class GenericProvider < BaseProvider
      def submit(order:, payload:, idempotency_key:)
        return manual_result(order:) unless api_mode?

        endpoint = pharmacy.metadata["orders_endpoint"].presence || "/orders"
        base_url = pharmacy.api_base_url.to_s
        url = "#{base_url}#{endpoint}"
        headers = {}
        headers["Authorization"] = "Bearer #{pharmacy.metadata['api_key']}" if pharmacy.metadata["api_key"].present?

        response = send_json(url:, payload:, headers:, idempotency_key:)

        if response.code.between?(200, 299)
          success_result(
            status: "accepted",
            external_order_id: response.body["order_id"] || response.body["id"],
            response_payload: response.body
          )
        else
          failure_result(
            error: "HTTP #{response.code}",
            response_payload: response.body
          )
        end
      end

      private

      def api_mode?
        pharmacy.fulfillment_mode_api? && pharmacy.api_base_url.present?
      end

      def manual_result(order:)
        success_result(
          status: "submitted",
          external_order_id: order.id,
          response_payload: {
            mode: pharmacy.fulfillment_mode,
            message: "Order queued for non-API fulfillment"
          }
        )
      end
    end
  end
end
