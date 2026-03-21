module PharmacyDispatch
  module Providers
    class BaseProvider
      def initialize(pharmacy)
        @pharmacy = pharmacy
      end

      private

      attr_reader :pharmacy

      def patient_profile(order)
        order.patient.profile_data.is_a?(Hash) ? order.patient.profile_data : {}
      end

      def patient_first_name(order)
        patient_profile(order)["first_name"].presence ||
          patient_profile(order).dig("name", "first").presence ||
          split_name(order).first ||
          "Patient"
      end

      def patient_last_name(order)
        patient_profile(order)["last_name"].presence ||
          patient_profile(order).dig("name", "last").presence ||
          split_name(order).last ||
          "Unknown"
      end

      def split_name(order)
        full = patient_profile(order)["full_name"].to_s.strip
        return [] if full.blank?

        full.split(/\s+/, 2)
      end

      def patient_dob(order)
        dob = order.patient.date_of_birth ||
              patient_profile(order)["date_of_birth"] ||
              patient_profile(order)["dayOfBirth"] ||
              patient_profile(order)["dateOfBirth"]
        return nil if dob.blank?

        Time.zone.parse(dob.to_s).to_date rescue Date.parse(dob.to_s) rescue nil
      end

      def patient_gender(order, fallback: "u")
        value = (order.patient.sex_at_birth.presence || patient_profile(order)["genderIdentity"] || patient_profile(order)["gender"]).to_s.downcase
        return "f" if value.match?(/woman|girl|female|f\b/)
        return "m" if value.match?(/man|boy|male|m\b/)

        fallback
      end

      def primary_address(order)
        address = order.patient.patient_addresses.find_by(is_primary: true, active: true)
        return {} unless address

        {
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state_code,
          postal_code: address.postal_code,
          country: address.country_code
        }
      end

      def normalized_phone(order, us_10_digit: false)
        digits = order.patient.phone.to_s.gsub(/\D/, "")
        if us_10_digit
          digits = digits[1..] if digits.length == 11 && digits.start_with?("1")
          return nil unless digits.length == 10

          return digits
        end

        return "+#{digits}" if order.patient.phone.to_s.strip.start_with?("+")
        return "+1#{digits}" if digits.length == 10

        digits.presence
      end

      def send_json(url:, payload:, headers:, idempotency_key:)
        started_at = Process.clock_gettime(Process::CLOCK_MONOTONIC)
        response = Integrations::HttpClient.post(
          url: url,
          body: payload,
          headers: headers.merge(
            "Content-Type" => "application/json",
            "Idempotency-Key" => idempotency_key
          ),
          read_timeout: 45
        )
        create_api_log(url:, idempotency_key:, payload:, response:, started_at:)
        response
      rescue StandardError => e
        failure_response(url:, idempotency_key:, payload:, started_at:, error: e)
      end

      def request_json(method:, url:, payload:, headers:, idempotency_key:)
        started_at = Process.clock_gettime(Process::CLOCK_MONOTONIC)
        response = Integrations::HttpClient.request(
          method,
          url: url,
          body: payload,
          headers: headers,
          read_timeout: 45
        )
        create_api_log(url:, idempotency_key:, payload:, response:, started_at:)
        response
      rescue StandardError => e
        failure_response(url:, idempotency_key:, payload:, started_at:, error: e)
      end

      def create_api_log(url:, idempotency_key:, payload:, response:, started_at:)
        ApiLog.create!(
          kind: "api",
          provider: "pharmacy",
          endpoint: url,
          idempotency_key: idempotency_key,
          status_code: response.code,
          latency_ms: ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started_at) * 1000).to_i,
          request_payload: payload,
          response_payload: response.body
        )
      rescue StandardError
        nil
      end

      def failure_response(url:, idempotency_key:, payload:, started_at:, error:)
        failure_body = { "error" => error.message }
        ApiLog.create!(
          kind: "api",
          provider: "pharmacy",
          endpoint: url,
          idempotency_key: idempotency_key,
          status_code: 0,
          latency_ms: ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started_at) * 1000).to_i,
          request_payload: payload,
          response_payload: failure_body
        ) rescue nil

        Integrations::HttpClient::Response.new(code: 0, body: failure_body, headers: {})
      end

      def success_result(status:, external_order_id:, response_payload:)
        {
          success: true,
          status: status,
          external_order_id: external_order_id,
          response_payload: response_payload
        }
      end

      def failure_result(error:, response_payload: {}, status: "failed")
        {
          success: false,
          status: status,
          error: error,
          response_payload: response_payload
        }
      end
    end
  end
end
