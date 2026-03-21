module AiPipeline
  module Adapters
    class MockAdapter
      def call(prompt:, input_payload:, output_schema:)
        notes = input_payload.map { |k, v| "#{k}: #{v}" }.join(" | ")

        {
          "summary" => "Auto summary generated from #{input_payload.keys.size} fields",
          "notes" => notes.truncate(1_000),
          "prompt_preview" => prompt.to_s.truncate(500),
          "schema" => output_schema
        }
      end
    end
  end
end
