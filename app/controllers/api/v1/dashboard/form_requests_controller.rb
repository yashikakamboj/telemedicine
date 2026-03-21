module Api
  module V1
    module Dashboard
      class FormRequestsController < BaseController
        def index
          scope = ::FormRequest.includes(:patient, :reviewed_by_user).order(created_at: :desc)
          scope = scope.where(status: params[:status]) if params[:status].present?
          scope = scope.where(request_type: params[:request_type]) if params[:request_type].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |record| serialize_form_request(record) }, meta: meta)
        end

        def show
          record = ::FormRequest.includes(:patient, :reviewed_by_user, ai_runs: :ai_prompt, ai_notes: %i[ai_prompt created_by_user]).find(params[:id])
          render_success(data: serialize_form_request(record, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Form request not found", status: :not_found)
        end

        def update
          record = ::FormRequest.find(params[:id])

          updates = form_request_update_params.to_h
          invoice = nil
          if updates["status"].present? && updates["status"] != record.status
            updates["reviewed_at"] = Time.current
            updates["reviewed_by_user_id"] = current_user.id
          end

          if record.update(updates)
            if record.status_approved?
              invoice = Workflows::FormRequestApprovalService.call(
                form_request: record,
                reviewer: current_user,
                notes: updates["clinical_notes"]
              )
            end

            record_audit_event(
              action: "dashboard.form_request_updated",
              resource: record,
              metadata: {
                status: record.status,
                reviewed_by_user_id: record.reviewed_by_user_id
              }
            )

            render_success(data: serialize_form_request(record, detailed: true).merge(
              invoice: invoice && {
                id: invoice.id,
                number: invoice.number,
                status: invoice.status,
                amount_due_cents: invoice.amount_due_cents
              }
            ))
          else
            render_error(message: "Unable to update form request", details: record.errors.full_messages)
          end
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Form request not found", status: :not_found)
        end

        def run_ai
          record = ::FormRequest.find(params[:id])
          result = AiPipeline::Executor.call(target: record, triggered_by_user_id: current_user.id)
          result_status =
            if result.is_a?(Hash)
              result[:status] || result["status"]
            end

          record_audit_event(
            action: "dashboard.form_request_ai_run",
            resource: record,
            metadata: { pipeline_status: result_status }
          )

          render_success(data: {
            id: record.id,
            result: result,
            derived_data: record.reload.derived_data
          })
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Form request not found", status: :not_found)
        end

        def approve
          record = ::FormRequest.find(params[:id])
          invoice = Workflows::FormRequestApprovalService.call(
            form_request: record,
            reviewer: current_user,
            notes: params[:notes]
          )

          record_audit_event(
            action: "dashboard.form_request_approved",
            resource: record,
            metadata: { invoice_id: invoice.id, status: record.reload.status }
          )

          render_success(data: {
            form_request_id: record.id,
            status: record.reload.status,
            invoice: {
              id: invoice.id,
              number: invoice.number,
              status: invoice.status,
              amount_due_cents: invoice.amount_due_cents
            }
          })
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Form request not found", status: :not_found)
        rescue StandardError => e
          render_error(message: "Unable to approve form request", details: [e.message])
        end

        private

        def form_request_update_params
          params.require(:form_request).permit(
            :status,
            :clinical_notes,
            :message_to_patient,
            :contraindications,
            :flagged,
            derived_data: {}
          )
        end

        def serialize_form_request(record, detailed: false)
          data = {
            id: record.id,
            patient_id: record.patient_id,
            patient_email: record.patient&.email,
            request_type: record.request_type,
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
            contraindications: record.contraindications,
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
