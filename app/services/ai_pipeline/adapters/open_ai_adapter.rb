module AiPipeline
  module Adapters
    class OpenAiAdapter
      def initialize(client: Integrations::OpenAi::Client.new)
        @client = client
      end

      def call(prompt:, input_payload:, output_schema:)
        result = @client.summarize_json(
          prompt: prompt,
          context: input_payload,
          schema: output_schema
        )

        output = result[:output]
        output = { "summary" => output.to_s } unless output.is_a?(Hash)
        output["_meta"] = {
          "model" => result[:model],
          "usage" => result[:usage]
        }
        output
      end
    end
  end
end
