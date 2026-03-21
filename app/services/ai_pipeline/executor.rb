module AiPipeline
  class Executor
    def self.call(target:, triggered_by_user_id: nil)
      new(target:, triggered_by_user_id:).call
    end

    def initialize(target:, triggered_by_user_id: nil)
      @target = target
      @triggered_by_user_id = triggered_by_user_id
      @adapter = build_adapter
    end

    def call
      bindings = AiPromptBinding.includes(:ai_prompt)
                                .joins(:ai_prompt)
                                .where(target_type: target_type, active: true, ai_prompts: { active: true })
                                .order(priority: :asc, created_at: :asc)

      return { runs: 0, updated_keys: [] } if bindings.empty?

      updated_keys = []

      bindings.each do |binding|
        next unless binding.applies_to_target?(target)

        run = create_run(binding)

        begin
          input_payload = resolve_input_payload(binding.ai_prompt)
          prompt_text = build_prompt(binding.ai_prompt, input_payload)
          output = @adapter.call(
            prompt: prompt_text,
            input_payload: input_payload,
            output_schema: binding.output_schema
          )

          persist_output(binding:, run:, input_payload:, output:)
          updated_keys << binding.output_key
        rescue StandardError => e
          run.update!(
            status: "failed",
            error_message: e.message,
            completed_at: Time.current
          )
        end
      end

      { runs: bindings.size, updated_keys: updated_keys.uniq }
    end

    private

    attr_reader :target

    def target_type
      target.class.name.underscore
    end

    def base_context
      {
        "form_data" => target.try(:form_data) || {},
        "derived_data" => target.try(:derived_data) || {},
        "patient" => {
          "id" => target.try(:patient)&.id,
          "email" => target.try(:patient)&.email,
          "status" => target.try(:patient)&.status
        }
      }
    end

    def resolve_input_payload(prompt)
      paths = extract_paths_from_template(prompt&.prompt_template)
      paths.each_with_object({}) do |path, hash|
        hash[path.to_s] = JsonResolver.fetch(base_context, path)
      end
    end

    def build_prompt(prompt, input_payload)
      values = input_payload.transform_keys { |k| k.to_s }
      PromptRenderer.render(template: prompt.prompt_template, values: values)
    end

    def extract_paths_from_template(template)
      template.to_s.scan(/\{\{\s*([^}]+?)\s*\}\}/).flatten.map(&:strip).uniq
    end

    def create_run(binding)
      AiRun.create!(
        ai_prompt_id: binding.ai_prompt_id,
        target_type: target.class.name,
        target_id: target.id,
        status: "running",
        started_at: Time.current,
        llm_model: ENV["OPENAI_MODEL"].presence || Rails.application.credentials.dig(:openai, :model).presence || "gpt-4.1-mini"
      )
    end

    def persist_output(binding:, run:, input_payload:, output:)
      target.with_lock do
        next_data = (target.derived_data || {}).deep_dup
        next_data[binding.output_key] = output
        target.update!(derived_data: next_data)
      end

      usage = output.is_a?(Hash) ? (output["_meta"] || {})["usage"] || {} : {}
      prompt_tokens = usage["input_tokens"] || usage["prompt_tokens"]
      completion_tokens = usage["output_tokens"] || usage["completion_tokens"]

      run.update!(
        status: "completed",
        input_snapshot: input_payload,
        output_payload: output,
        completed_at: Time.current,
        prompt_tokens: prompt_tokens,
        completion_tokens: completion_tokens,
        total_tokens: usage["total_tokens"] || estimate_tokens(input_payload, output)
      )

      create_note_if_needed(binding, output)
    end

    def create_note_if_needed(binding, output)
      config = binding.output_schema || {}
      return unless config["create_note"]

      content = output["notes"] || output["summary"] || output.to_json
      note_type = config["note_type"].presence || "summary"

      AiNote.create!(
        target_type: target.class.name,
        target_id: target.id,
        ai_prompt_id: binding.ai_prompt_id,
        created_by_user_id: @triggered_by_user_id,
        note_type: note_type,
        content: content,
        metadata: { "binding_id" => binding.id }
      )
    end

    def estimate_tokens(input_payload, output)
      ((input_payload.to_json.length + output.to_json.length) / 4.0).ceil
    end

    def build_adapter
      AiPipeline::Adapters::OpenAiAdapter.new
    end
  end
end
