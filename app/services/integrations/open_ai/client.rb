module Integrations
  module OpenAi
    class Client
      API_URL = "https://api.openai.com/v1/responses".freeze

      def initialize(
        api_key: ENV["OPENAI_API_KEY"].presence || Rails.application.credentials.dig(:openai, :api_key),
        model: ENV["OPENAI_MODEL"].presence || Rails.application.credentials.dig(:openai, :model).presence || "gpt-4.1-mini"
      )
        @api_key = api_key
        @model = model
      end

      def summarize_json(prompt:, context:, schema: nil)
        raise ArgumentError, "OPENAI_API_KEY is not set" if @api_key.blank?

        instruction = [
          "You are a clinical assistant for telemedicine.",
          "Return valid JSON only.",
          "Provide concise clinical summary and decision-support notes.",
          schema_instruction(schema)
        ].compact.join("\n")

        payload = {
          model: @model,
          input: [
            { role: "system", content: instruction },
            {
              role: "user",
              content: [
                { type: "input_text", text: "Prompt:\n#{prompt}" },
                { type: "input_text", text: "Context JSON:\n#{context.to_json}" }
              ]
            }
          ]
        }

        started_at = Process.clock_gettime(Process::CLOCK_MONOTONIC)
        response = Integrations::HttpClient.post(
          url: API_URL,
          body: payload,
          headers: {
            "Authorization" => "Bearer #{@api_key}",
            "Content-Type" => "application/json"
          },
          read_timeout: 60
        )
        latency_ms = elapsed_ms(started_at)

        create_api_log(response:, latency_ms:, payload: payload)

        unless response.code.between?(200, 299)
          message = response.body.is_a?(Hash) ? response.body["error"] || response.body : response.body
          raise "OpenAI request failed (#{response.code}): #{message}"
        end

        text_output = extract_text_output(response.body)
        parsed_output = JSON.parse(text_output) rescue { "summary" => text_output.to_s }

        {
          output: parsed_output,
          usage: response.body["usage"] || {},
          raw_response: response.body,
          model: response.body["model"] || @model
        }
      end

      private

      def extract_text_output(body)
        output = body["output"]
        return body["output_text"].to_s if output.blank?

        output.each do |entry|
          (entry["content"] || []).each do |content|
            text = content["text"]
            return text if text.present?
          end
        end

        body["output_text"].to_s
      end

      def schema_instruction(schema)
        return nil if schema.blank?

        keys = if schema.is_a?(Hash)
                 schema["json_keys"] || schema[:json_keys]
               else
                 nil
               end

        return nil if keys.blank?

        "Output JSON must include keys: #{Array(keys).join(", ")}."
      end

      def elapsed_ms(started_at)
        ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started_at) * 1000).to_i
      end

      def create_api_log(response:, latency_ms:, payload:)
        ApiLog.create!(
          kind: "api",
          provider: "openai",
          endpoint: API_URL,
          status_code: response.code,
          latency_ms: latency_ms,
          request_payload: {
            model: payload[:model],
            input_size: payload[:input].to_json.bytesize
          },
          response_payload: response.body
        )
      rescue StandardError
        nil
      end
    end
  end
end
