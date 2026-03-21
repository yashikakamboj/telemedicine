module Api
  module V1
    module Dashboard
      class AiPromptsController < BaseController
        before_action :require_admin!, only: %i[create update destroy]

        def index
          scope = ::AiPrompt.includes(:ai_prompt_bindings).order(updated_at: :desc)
          scope = scope.where(active: ActiveModel::Type::Boolean.new.cast(params[:active])) if params[:active].present?
          scope = scope.where(target_type: params[:target_type]) if params[:target_type].present?
          scope = scope.where("name ILIKE ?", "%#{params[:q].strip}%") if params[:q].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |prompt| serialize_prompt(prompt) }, meta: meta)
        end

        def show
          prompt = ::AiPrompt.includes(:ai_prompt_bindings, :ai_runs, :ai_notes).find(params[:id])
          render_success(data: serialize_prompt(prompt, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "AI prompt not found", status: :not_found)
        end

        def create
          prompt = ::Dashboard::AiPrompts::UpsertPrompt.create!(ai_prompt_params.to_h)

          record_audit_event(
            action: "dashboard.ai_prompt_created",
            resource: prompt,
            metadata: { target_type: prompt.target_type, version: prompt.version, binding_count: prompt.ai_prompt_bindings.count }
          )

          render_success(data: serialize_prompt(prompt.reload, detailed: true), status: :created)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to create AI prompt", details: e.record.errors.full_messages)
        end

        def update
          prompt = ::AiPrompt.find(params[:id])
          ::Dashboard::AiPrompts::UpsertPrompt.update!(
            prompt,
            ai_prompt_params.to_h,
            update_bindings: params[:ai_prompt].key?(:bindings)
          )

          record_audit_event(
            action: "dashboard.ai_prompt_updated",
            resource: prompt,
            metadata: { target_type: prompt.target_type, version: prompt.version, binding_count: prompt.ai_prompt_bindings.count }
          )

          render_success(data: serialize_prompt(prompt.reload, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "AI prompt not found", status: :not_found)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to update AI prompt", details: e.record.errors.full_messages)
        end

        def destroy
          prompt = ::AiPrompt.find(params[:id])
          prompt.destroy!

          record_audit_event(
            action: "dashboard.ai_prompt_deleted",
            resource: prompt,
            metadata: { target_type: prompt.target_type, version: prompt.version }
          )

          render_success(data: { id: prompt.id, deleted: true })
        rescue ActiveRecord::RecordNotFound
          render_error(message: "AI prompt not found", status: :not_found)
        end

        def key_catalog
          render_success(data: ::Dashboard::AiPrompts::KeyCatalogBuilder.call)
        end

        private

        def serialize_prompt(prompt, detailed: false)
          ::Dashboard::AiPrompts::PromptSerializer.call(prompt, detailed: detailed)
        end

        def ai_prompt_params
          params.require(:ai_prompt).permit(
            :name,
            :target_type,
            :version,
            :active,
            :prompt_template,
            metadata: {},
            bindings: [
              :id,
              :target_type,
              :output_key,
              :priority,
              :active,
              { form_template_ids: [] },
              output_schema: {}
            ]
          )
        end

      end
    end
  end
end
