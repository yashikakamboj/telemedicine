module Dashboard
  module AiPrompts
    class PromptSerializer
      def self.call(prompt, detailed: false)
        new(prompt, detailed: detailed).call
      end

      def initialize(prompt, detailed: false)
        @prompt = prompt
        @detailed = detailed
      end

      def call
        data = {
          id: prompt.id,
          name: prompt.name,
          target_type: prompt.target_type,
          version: prompt.version,
          active: prompt.active,
          updated_at: prompt.updated_at,
          binding_count: prompt.ai_prompt_bindings.size
        }

        return data unless detailed

        data.merge(
          prompt_template: prompt.prompt_template,
          metadata: prompt.metadata,
          bindings: serialize_bindings,
          run_stats: run_stats,
          recent_runs: recent_runs
        )
      end

      private

      attr_reader :prompt, :detailed

      def serialize_bindings
        prompt.ai_prompt_bindings.order(priority: :asc).map do |binding|
          {
            id: binding.id,
            target_type: binding.target_type,
            output_key: binding.output_key,
            priority: binding.priority,
            active: binding.active,
            form_template_ids: binding.form_template_ids,
            output_schema: binding.output_schema
          }
        end
      end

      def run_stats
        {
          total_runs: prompt.ai_runs.count,
          completed_runs: prompt.ai_runs.where(status: "completed").count,
          failed_runs: prompt.ai_runs.where(status: "failed").count
        }
      end

      def recent_runs
        prompt.ai_runs.order(created_at: :desc).limit(10).map do |run|
          {
            status: run.status,
            target_type: run.target_type,
            llm_model: run.llm_model,
            prompt_tokens: run.prompt_tokens,
            completion_tokens: run.completion_tokens,
            total_tokens: run.total_tokens,
            error_message: run.error_message,
            created_at: run.created_at,
            completed_at: run.completed_at
          }
        end
      end
    end
  end
end
