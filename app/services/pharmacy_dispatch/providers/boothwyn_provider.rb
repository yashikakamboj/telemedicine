module PharmacyDispatch
  module Providers
    class BoothwynProvider < BaseProvider
      def submit(order:, payload:, idempotency_key:)
        gateway = pharmacy.api_base_url.to_s
        api_key = pharmacy.metadata["api_key"].presence || ENV["BOOTHWYN_PHARMACY_KEY"]
        endpoint = pharmacy.metadata["orders_endpoint"].presence || ENV["BOOTHWYN_PHARMACY_API_PATH"].presence || "/api/Prescriptions/B2B"

        return failure_result(error: "Missing Boothwyn api_base_url") if gateway.blank?
        return failure_result(error: "Missing Boothwyn api key") if api_key.blank?

        boothwyn_payload = build_boothwyn_payload(order:, payload:)
        url = "#{gateway}#{endpoint}"

        response = send_json(
          url: url,
          payload: boothwyn_payload,
          headers: { "x-functions-key" => api_key },
          idempotency_key: idempotency_key
        )

        if response.code.between?(200, 299)
          success_result(status: "accepted", external_order_id: order.id, response_payload: response.body)
        else
          failure_result(error: "Boothwyn HTTP #{response.code}", response_payload: response.body)
        end
      end

      private

      def build_boothwyn_payload(order:, payload:)
        address = primary_address(order)
        dob = patient_dob(order)&.strftime("%m-%d-%Y")

        {
          caseId: order.id,
          program: pharmacy.metadata["program"].to_s,
          orderType: pharmacy.metadata["order_type"].presence || 1,
          shippingMethod: pharmacy.metadata["shipping_method"].presence || 26,
          patient: {
            firstName: patient_first_name(order),
            lastName: patient_last_name(order),
            email: order.patient.email,
            phoneNumber: normalized_phone(order),
            dateOfBirth: dob,
            gender: patient_gender(order, fallback: "m").upcase,
            address: {
              address1: address[:line1],
              address2: address[:line2],
              city: address[:city],
              state: address[:state],
              zipCode: address[:postal_code]
            }
          },
          allergies: [],
          medications: [],
          conditions: [],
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
              mod: nil,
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
