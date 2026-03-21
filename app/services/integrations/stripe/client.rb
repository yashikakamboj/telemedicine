require "base64"
require "openssl"
require "uri"

module Integrations
  module Stripe
    class Client
      API_BASE = "https://api.stripe.com/v1".freeze

      def initialize(
        secret_key: ENV["STRIPE_SECRET_KEY"].presence || Rails.application.credentials.dig(:stripe, :secret_key),
        webhook_secret: ENV["STRIPE_WEBHOOK_SECRET"].presence || Rails.application.credentials.dig(:stripe, :webhook_secret)
      )
        @secret_key = secret_key
        @webhook_secret = webhook_secret
      end

      def create_or_fetch_customer(patient)
        return patient.stripe_customer_id if patient.stripe_customer_id.present?

        response = post_form(
          "/customers",
          {
            email: patient.email,
            phone: patient.phone,
            "metadata[patient_id]" => patient.id
          }
        )
        raise stripe_error(response) unless response.code.between?(200, 299)

        customer_id = response.body["id"]
        patient.update!(stripe_customer_id: customer_id)
        customer_id
      end

      def create_setup_intent(patient)
        customer_id = create_or_fetch_customer(patient)

        response = post_form(
          "/setup_intents",
          {
            customer: customer_id,
            usage: "off_session",
            "payment_method_types[]" => "card",
            "metadata[patient_id]" => patient.id
          }
        )
        raise stripe_error(response) unless response.code.between?(200, 299)

        {
          setup_intent_id: response.body["id"],
          client_secret: response.body["client_secret"],
          customer_id: customer_id,
          status: response.body["status"]
        }
      end

      def retrieve_setup_intent(setup_intent_id)
        response = get("/setup_intents/#{setup_intent_id}")
        raise stripe_error(response) unless response.code.between?(200, 299)

        response.body
      end

      def create_and_confirm_payment_intent(invoice:, patient:, payment_method_id: nil)
        customer_id = create_or_fetch_customer(patient)
        chosen_payment_method = payment_method_id.presence || patient.stripe_default_payment_method_id
        raise ArgumentError, "No default payment method found for patient" if chosen_payment_method.blank?

        response = post_form(
          "/payment_intents",
          {
            amount: invoice.amount_due_cents,
            currency: invoice.currency,
            customer: customer_id,
            payment_method: chosen_payment_method,
            confirm: true,
            off_session: true,
            description: "Invoice #{invoice.number}",
            "metadata[invoice_id]" => invoice.id,
            "metadata[patient_id]" => patient.id,
            "metadata[form_request_id]" => invoice.form_request_id
          }
        )

        body = response.body
        {
          success: response.code.between?(200, 299) && body["status"] == "succeeded",
          status: body["status"],
          payment_intent_id: body["id"],
          client_secret: body["client_secret"],
          response: body,
          error: response.code.between?(200, 299) ? nil : stripe_error(response)
        }
      end

      def verify_webhook_signature!(payload:, signature_header:)
        return true if @webhook_secret.blank?

        timestamp, signatures = parse_signature_header(signature_header)
        raise ArgumentError, "Missing Stripe signature header" if timestamp.blank? || signatures.empty?

        signed_payload = "#{timestamp}.#{payload}"
        expected = OpenSSL::HMAC.hexdigest("SHA256", @webhook_secret, signed_payload)
        valid = signatures.any? { |sig| secure_compare(sig, expected) }

        raise ArgumentError, "Invalid Stripe webhook signature" unless valid
        raise ArgumentError, "Stale Stripe webhook signature" if (Time.now.to_i - timestamp.to_i).abs > 300

        true
      end

      private

      def get(path)
        request(:get, path: path)
      end

      def post_form(path, params)
        encoded = URI.encode_www_form(params.compact)
        request(:post, path: path, body: encoded, content_type: "application/x-www-form-urlencoded")
      end

      def request(method, path:, body: nil, content_type: nil)
        raise ArgumentError, "STRIPE_SECRET_KEY is not set" if @secret_key.blank?

        headers = {
          "Authorization" => "Bearer #{@secret_key}"
        }
        headers["Content-Type"] = content_type if content_type.present?

        started_at = Process.clock_gettime(Process::CLOCK_MONOTONIC)
        response = Integrations::HttpClient.request(
          method,
          url: "#{API_BASE}#{path}",
          body: body,
          headers: headers,
          read_timeout: 60
        )

        ApiLog.create!(
          kind: "api",
          provider: "stripe",
          endpoint: "#{API_BASE}#{path}",
          status_code: response.code,
          latency_ms: ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started_at) * 1000).to_i,
          request_payload: body.present? ? { raw: body.to_s.truncate(2000) } : {},
          response_payload: response.body
        ) rescue nil

        response
      end

      def stripe_error(response)
        body = response.body.is_a?(Hash) ? response.body : {}
        error_msg = body.dig("error", "message") || body["message"] || "Stripe request failed"
        "#{error_msg} (HTTP #{response.code})"
      end

      def parse_signature_header(header)
        parts = header.to_s.split(",")
        timestamp = nil
        signatures = []

        parts.each do |part|
          key, value = part.split("=", 2)
          next if key.blank? || value.blank?

          timestamp = value if key == "t"
          signatures << value if key == "v1"
        end

        [timestamp, signatures]
      end

      def secure_compare(a, b)
        return false if a.blank? || b.blank? || a.bytesize != b.bytesize

        ActiveSupport::SecurityUtils.secure_compare(a, b)
      end
    end
  end
end
