module Api
  module V1
    module Patient
      class FollowUpFormsController < BaseController
        def index
          records, meta = paginate(current_patient.follow_up_forms.order(created_at: :desc))
          render_success(data: records.map { |record| serialize_follow_up(record) }, meta: meta)
        end

        def create
          record = current_patient.follow_up_forms.new(follow_up_params)
          record.submitted_at ||= Time.current
          record.status = "pending"

          if record.save
            AiPipelineJob.perform_later("FollowUpForm", record.id)
            render_success(data: serialize_follow_up(record, detailed: true), status: :created)
          else
            render_error(message: "Unable to submit follow up", details: record.errors.full_messages)
          end
        end

        private

        def follow_up_params
          params.require(:follow_up_form).permit(:form_request_id, :subscription_id, form_data: {})
        end

        def serialize_follow_up(record, detailed: false)
          data = {
            id: record.id,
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
            message_to_patient: record.message_to_patient
          )
        end
      end
    end
  end
end
