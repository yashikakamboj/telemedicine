module Api
  module V1
    module Patient
      class FormRequestsController < BaseController
        def index
          records, meta = paginate(current_patient.form_requests.order(created_at: :desc))
          render_success(data: records.map { |record| serialize_form_request(record) }, meta: meta)
        end

        def show
          record = current_patient.form_requests.find(params[:id])
          render_success(data: serialize_form_request(record, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Form request not found", status: :not_found)
        end

        def create
          record = current_patient.form_requests.new(form_request_params)
          record.submitted_at ||= Time.current
          record.status = "pending"

          if record.save
            AiPipelineJob.perform_later("FormRequest", record.id)
            enqueue_submission_sms(record)
            render_success(data: serialize_form_request(record, detailed: true), status: :created)
          else
            render_error(message: "Unable to submit form request", details: record.errors.full_messages)
          end
        end

        private

        def form_request_params
          params.require(:form_request).permit(:request_type, :subscription_id, :package_id, :pharmacy_id, form_data: {})
        end

        def serialize_form_request(record, detailed: false)
          data = {
            id: record.id,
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
            message_to_patient: record.message_to_patient
          )
        end

        def enqueue_submission_sms(record)
          return unless current_patient.phone.present?
          return unless ActiveModel::Type::Boolean.new.cast(ENV.fetch("SMS_ON_FORM_SUBMISSION", "true"))

          SmsNotificationJob.perform_later(
            patient_id: current_patient.id,
            body: "We received your #{record.request_type} form. Our care team is reviewing it now.",
            template_key: "form_request_received"
          )
        end
      end
    end
  end
end
