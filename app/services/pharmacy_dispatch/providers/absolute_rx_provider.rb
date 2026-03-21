module PharmacyDispatch
  module Providers
    class AbsoluteRxProvider < BaseProvider
      def submit(order:, payload:, idempotency_key:)
        api_key = pharmacy.metadata["api_key"].presence || ENV["ABSOLUTE_RX_PHARMACY_KEY"]
        endpoint = pharmacy.metadata["orders_endpoint"].presence || "/api/clinics/orders"
        return failure_result(error: "Missing AbsoluteRx api_key") if api_key.blank?
        return failure_result(error: "Missing pharmacy api_base_url") if pharmacy.api_base_url.blank?

        patient_external_id = upsert_pharmacy_patient(order:, api_key:, idempotency_key:)
        return failure_result(error: "Unable to upsert patient on AbsoluteRx") if patient_external_id.blank?

        absolute_payload = build_absolute_order_payload(order:, payload:, patient_external_id:)
        url = "#{pharmacy.api_base_url}#{endpoint}?api_key=#{api_key}"

        response = send_json(url:, payload: absolute_payload, headers: {}, idempotency_key:)
        if response.code.between?(200, 299)
          external = response.body.dig("data", "number") || response.body.dig("data", "id") || response.body["id"]
          success_result(status: "accepted", external_order_id: external, response_payload: response.body)
        else
          failure_result(error: "AbsoluteRx HTTP #{response.code}", response_payload: response.body)
        end
      end

      private

      def upsert_pharmacy_patient(order:, api_key:, idempotency_key:)
        external_id = absolute_external_id(order)
        external_id = create_pharmacy_patient(order:, api_key:, idempotency_key:) if external_id.blank?
        return nil if external_id.blank?

        update_pharmacy_patient(order:, api_key:, idempotency_key:, external_id:)
        external_id
      rescue StandardError
        nil
      end

      def absolute_external_id(order)
        profile = order.patient.profile_data.is_a?(Hash) ? order.patient.profile_data : {}
        (profile.dig("pharmacy_external_ids", "absolute_rx") || profile["absolute_id"]).presence
      end

      def persist_absolute_external_id(order, external_id)
        profile = order.patient.profile_data.is_a?(Hash) ? order.patient.profile_data.deep_dup : {}
        profile["pharmacy_external_ids"] ||= {}
        profile["pharmacy_external_ids"]["absolute_rx"] = external_id
        profile["absolute_id"] = external_id
        order.patient.update!(profile_data: profile)
      end

      def create_pharmacy_patient(order:, api_key:, idempotency_key:)
        payload = absolute_patient_payload(order)
        response = send_json(
          url: "#{pharmacy.api_base_url}/api/clinics/patients?api_key=#{api_key}",
          payload: payload,
          headers: {},
          idempotency_key: idempotency_key
        )
        return nil unless response.code.between?(200, 299)

        external_id = response.body.dig("data", "id") || response.body["id"]
        persist_absolute_external_id(order, external_id) if external_id.present?
        external_id
      end

      def update_pharmacy_patient(order:, api_key:, idempotency_key:, external_id:)
        send_json(
          url: "#{pharmacy.api_base_url}/api/clinics/patients/#{external_id}?api_key=#{api_key}",
          payload: absolute_patient_payload(order),
          headers: {},
          idempotency_key: idempotency_key
        )
      end

      def absolute_patient_payload(order)
        address = primary_address(order)
        dob = patient_dob(order)&.strftime("%Y-%m-%d")

        {
          first_name: patient_first_name(order),
          middle_name: "",
          last_name: patient_last_name(order),
          dob: dob,
          gender: patient_gender(order, fallback: "u"),
          allergies: [{ name: "No Known Allergies" }],
          diseases: [{ name: "No Known Disease/Condition" }],
          medications: [],
          email: order.patient.email,
          phone_number: normalized_phone(order, us_10_digit: true),
          address: {
            street: address[:line1].to_s,
            street_2: address[:line2].to_s,
            city: address[:city].to_s,
            state: address[:state].to_s,
            zip: address[:postal_code].to_s
          }
        }
      end

      def build_absolute_order_payload(order:, payload:, patient_external_id:)
        {
          patient_id: patient_external_id,
          physician_id: pharmacy.metadata["physician_id"].presence || "3780",
          ship_to_clinic: "0",
          service_type: pharmacy.metadata["service_type"].presence || "two_day",
          signature_required: "0",
          memo: order.metadata["pharmacy_notes"].presence || "Telemedicine order",
          external_id: order.id,
          products: payload[:items].map do |item|
            {
              sku: item[:sku],
              quantity: item[:quantity],
              refills: 0,
              days_supply: 30 * item[:quantity].to_i,
              sig: item[:metadata].to_h["directions"].presence || default_sig(item),
              medical_necessity: item[:metadata].to_h["medical_necessity"].presence || "Prescriber-approved telemedicine medication."
            }
          end
        }
      end

      def default_sig(item)
        "Take #{item[:quantity]} unit(s) as directed by prescriber"
      end
    end
  end
end
