require "base64"
require "uri"

module Integrations
  module Twilio
    class Client
      API_BASE = "https://api.twilio.com/2010-04-01".freeze

      def initialize(account_sid: ENV["TWILIO_ACCOUNT_SID"], auth_token: ENV["TWILIO_AUTH_TOKEN"], from_number: ENV["TWILIO_PHONE_NUMBER"])
        @account_sid = account_sid
        @auth_token = auth_token
        @from_number = from_number
      end

      def send_sms(to:, body:, status_callback: nil)
        validate_config!

        form = {
          "From" => @from_number,
          "To" => normalize_phone(to),
          "Body" => body.to_s
        }
        form["StatusCallback"] = status_callback if status_callback.present?

        endpoint = "#{API_BASE}/Accounts/#{@account_sid}/Messages.json"
        started_at = Process.clock_gettime(Process::CLOCK_MONOTONIC)
        response = Integrations::HttpClient.post(
          url: endpoint,
          body: URI.encode_www_form(form),
          headers: {
            "Authorization" => "Basic #{basic_auth_token}",
            "Content-Type" => "application/x-www-form-urlencoded"
          }
        )
        latency_ms = ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started_at) * 1000).to_i

        create_api_log(endpoint:, response:, latency_ms: latency_ms)

        success = response.code.between?(200, 299)
        {
          success: success,
          status_code: response.code,
          message_sid: response.body["sid"],
          status: response.body["status"],
          response_payload: response.body,
          error: success ? nil : twilio_error_message(response.body)
        }
      end

      private

      def validate_config!
        missing = []
        missing << "TWILIO_ACCOUNT_SID" if @account_sid.blank?
        missing << "TWILIO_AUTH_TOKEN" if @auth_token.blank?
        missing << "TWILIO_PHONE_NUMBER" if @from_number.blank?

        raise ArgumentError, "Missing Twilio config: #{missing.join(', ')}" if missing.any?
      end

      def basic_auth_token
        Base64.strict_encode64("#{@account_sid}:#{@auth_token}")
      end

      def normalize_phone(phone)
        number = phone.to_s.strip.gsub(/[^\d+]/, "")
        return number if number.start_with?("+")
        return "+1#{number}" if number.length == 10

        number
      end

      def twilio_error_message(body)
        body["message"].presence || body["error_message"].presence || "Twilio request failed"
      end

      def create_api_log(endpoint:, response:, latency_ms:)
        ApiLog.create!(
          kind: "api",
          provider: "twilio",
          endpoint: endpoint,
          status_code: response.code,
          latency_ms: latency_ms,
          response_payload: response.body
        )
      rescue StandardError
        nil
      end
    end
  end
end
