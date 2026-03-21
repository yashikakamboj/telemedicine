module PharmacyDispatch
  module Providers
    class LifefileProvider < BaseProvider
      def submit(order:, payload:, idempotency_key:)
        headers, base_url = resolve_lifefile_connection!
        endpoint = pharmacy.metadata["orders_endpoint"].presence || "/lfapi/v1/order"

        lifefile_payload = build_lifefile_payload(order:, payload:)
        url = "#{base_url}#{endpoint}"

        response = send_json(
          url: url,
          payload: lifefile_payload,
          headers: headers,
          idempotency_key: idempotency_key
        )

        if response.code.between?(200, 299)
          external = response.body.dig("data", "orderId") || response.body.dig("order", "id") || response.body["orderId"] || order.id
          success_result(status: "accepted", external_order_id: external, response_payload: response.body)
        else
          failure_result(error: "LifeFile HTTP #{response.code}", response_payload: response.body)
        end
      rescue ArgumentError => e
        failure_result(error: e.message)
      end

      private

      def resolve_lifefile_connection!
        creds = pharmacy.metadata["credentials"]
        if creds.is_a?(Hash) && creds.present?
          headers = creds.except("endpoint", "base_url", "host")
          base_url = normalize_base_url(creds["base_url"] || creds["endpoint"] || creds["host"] || pharmacy.api_base_url)
          return [headers, base_url]
        end

        provider = pharmacy.metadata["provider"].to_s.downcase
        env_json = if provider == "vios"
                     ENV["PHARMACY_VIOS_CREDS"]
                   else
                     ENV["PHARMACY_HALLANDALE_CREDS"]
                   end

        parsed = JSON.parse(env_json.to_s) rescue {}
        endpoint_host = parsed.delete("HALLANDALE_ENDPOINT") || parsed.delete("VIOS_ENDPOINT") || pharmacy.api_base_url
        base_url = normalize_base_url(endpoint_host)

        raise ArgumentError, "Missing LifeFile credentials" if parsed.blank?
        raise ArgumentError, "Missing LifeFile endpoint" if base_url.blank?

        [parsed, base_url]
      end

      def normalize_base_url(value)
        raw = value.to_s.strip
        return nil if raw.blank?

        raw = "https://#{raw}" unless raw.start_with?("http://", "https://")
        raw.chomp("/")
      end

      def build_lifefile_payload(order:, payload:)
        practice_id = pharmacy.metadata["practice_id"].presence || default_practice_id
        address = primary_address(order)
        dob = patient_dob(order)&.strftime("%Y-%m-%d")

        {
          message: {
            id: order.id,
            practiceID: practice_id,
            sentTime: Time.current.utc.strftime("%Y-%m-%dT%H:%M:%SZ")
          },
          order: {
            general: {
              referenceId: order.id,
              statusId: "New"
            },
            practice: { id: practice_id },
            prescriber: {
              firstName: pharmacy.metadata["prescriber_first_name"].presence || "MICHEL",
              lastName: pharmacy.metadata["prescriber_last_name"].presence || "CHOUEIRI",
              npi: pharmacy.metadata["prescriber_npi"].presence || "1780991869"
            },
            patient: {
              gender: patient_gender(order, fallback: "u"),
              lastName: patient_last_name(order),
              firstName: patient_first_name(order),
              dateOfBirth: dob,
              address1: address[:line1],
              address2: address[:line2],
              city: address[:city],
              state: address[:state],
              zip: address[:postal_code],
              country: address[:country],
              phoneMobile: normalized_phone(order),
              email: order.patient.email
            },
            shipping: {
              recipientType: "patient",
              recipientLastName: patient_last_name(order),
              recipientFirstName: patient_first_name(order),
              recipientPhone: normalized_phone(order),
              recipientEmail: order.patient.email,
              service: pharmacy.metadata["shipping_service"].presence || 6230,
              addressLine1: address[:line1],
              addressLine2: address[:line2],
              city: address[:city],
              state: address[:state],
              zipCode: address[:postal_code],
              country: address[:country]
            },
            billing: { payorType: "doc" },
            rxs: payload[:items].map { |item| lifefile_rx(item) }
          }
        }
      end

      def lifefile_rx(item)
        meta = item[:metadata].to_h
        {
          rxType: "new",
          drugName: item[:title],
          drugStrength: meta["drug_strength"],
          drugForm: meta["drug_form"].presence || "INJECTABLE",
          quantity: item[:quantity].to_i,
          quantityUnits: meta["quantity_units"].presence || "VIALS",
          directions: meta["directions"].presence || "Use as directed",
          note: meta["note"].presence || "Telemedicine",
          rxNote: meta["rx_note"].presence || "Telemedicine",
          refills: meta["refills"].to_i,
          daysSupply: meta["days_supply"].to_i.positive? ? meta["days_supply"].to_i : 30 * item[:quantity].to_i
        }.compact
      end

      def default_practice_id
        provider = pharmacy.metadata["provider"].to_s.downcase
        provider == "vios" ? 995587 : 1192235
      end
    end
  end
end
