module PharmacyDispatch
  module Providers
    class PharmacyHubProvider < BaseProvider
      def submit(order:, payload:, idempotency_key:)
        api_key = pharmacy.metadata["api_key"].presence || ENV["THE_PHARMACY_HUB_KEY"]
        endpoint = pharmacy.metadata["orders_endpoint"].presence || "/api/orders"
        return failure_result(error: "Missing Pharmacy Hub api_key") if api_key.blank?
        return failure_result(error: "Missing pharmacy api_base_url") if pharmacy.api_base_url.blank?

        url = "#{pharmacy.api_base_url}#{endpoint}"
        hub_payload = build_hub_payload(order:, payload:)

        response = send_json(
          url: url,
          payload: hub_payload,
          headers: { "X-API-Key" => api_key },
          idempotency_key: idempotency_key
        )

        if response.code.between?(200, 299)
          external = response.body.dig("data", "order_id") || response.body["order_id"] || response.body["id"] || order.id
          success_result(status: "accepted", external_order_id: external, response_payload: response.body)
        else
          failure_result(error: "PharmacyHub HTTP #{response.code}", response_payload: response.body)
        end
      end

      private

      def build_hub_payload(order:, payload:)
        address = primary_address(order)
        dob = patient_dob(order)&.strftime("%Y-%m-%d")

        {
          caseId: order.id,
          patient: {
            firstName: patient_first_name(order),
            lastName: patient_last_name(order),
            email: order.patient.email,
            phoneNumber: normalized_phone(order),
            dateOfBirth: dob,
            gender: patient_gender(order, fallback: "u"),
            address: {
              address1: address[:line1],
              address2: address[:line2],
              city: address[:city],
              state: address[:state],
              zipCode: address[:postal_code],
              country: address[:country]
            }
          },
          clinician: {
            fullName: pharmacy.metadata["prescriber_full_name"].presence || "MICHEL CHOUEIRI",
            licenses: [
              { type: "npi", value: pharmacy.metadata["prescriber_npi"].presence || "1780991869" },
              { type: "dea", value: pharmacy.metadata["prescriber_dea"].to_s }
            ]
          },
          prescriptions: payload[:items].map do |item|
            meta = item[:metadata].to_h
            {
              sku: item[:sku],
              amount: item[:quantity],
              unit: meta["unit"].presence || "vial",
              daysSupply: meta["days_supply"].to_i.positive? ? meta["days_supply"].to_i : 30 * item[:quantity].to_i,
              instructions: meta["directions"].presence || "Use as directed",
              notes: meta["notes"].presence || item[:title]
            }
          end
        }
      end
    end
  end
end
