module Api
  module V1
    module Dashboard
      class FollowUpFormsController < BaseController
        def index
          scope = ::FollowUpForm.includes(:patient, :reviewed_by_user).order(created_at: :desc)
          scope = scope.where(status: params[:status]) if params[:status].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |record| serialize_follow_up(record) }, meta: meta)
        end

        def show
          record = ::FollowUpForm.includes(:patient, :reviewed_by_user, ai_runs: :ai_prompt, ai_notes: %i[ai_prompt created_by_user]).find(params[:id])
          render_success(data: serialize_follow_up(record, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Follow up form not found", status: :not_found)
        end

        def run_ai
          record = ::FollowUpForm.find(params[:id])
          result = AiPipeline::Executor.call(target: record, triggered_by_user_id: current_user.id)
          result_status =
            if result.is_a?(Hash)
              result[:status] || result["status"]
            end

          record_audit_event(
            action: "dashboard.follow_up_form_ai_run",
            resource: record,
            metadata: { pipeline_status: result_status }
          )

          render_success(data: { id: record.id, result: result, derived_data: record.reload.derived_data })
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Follow up form not found", status: :not_found)
        end

        private

        def serialize_follow_up(record, detailed: false)
          data = {
            id: record.id,
            patient_id: record.patient_id,
            patient_email: record.patient&.email,
            status: record.status,
            submitted_at: record.submitted_at,
            reviewed_at: record.reviewed_at,
            created_at: record.created_at
          }
          return data unless detailed

          data.merge(
            form_data: record.form_data,
            derived_data: record.derived_data,
            clinical_notes: record.clinical_notes,
            message_to_patient: record.message_to_patient,
            reviewed_by_user_email: record.reviewed_by_user&.email,
            ai_runs: record.ai_runs.order(created_at: :desc).limit(10).map do |run|
              {
                status: run.status,
                prompt_name: run.ai_prompt&.name,
                llm_model: run.llm_model,
                prompt_tokens: run.prompt_tokens,
                completion_tokens: run.completion_tokens,
                total_tokens: run.total_tokens,
                error_message: run.error_message,
                created_at: run.created_at,
                completed_at: run.completed_at
              }
            end,
            ai_notes: record.ai_notes.order(created_at: :desc).limit(20).map do |note|
              {
                note_type: note.note_type,
                content: note.content,
                prompt_name: note.ai_prompt&.name,
                created_by_email: note.created_by_user&.email,
                created_at: note.created_at
              }
            end
          )
        end
      end
    end
  end
end
