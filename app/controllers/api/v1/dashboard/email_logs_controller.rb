module Api
  module V1
    module Dashboard
      class EmailLogsController < BaseController
        def index
          scope = ::EmailLog.includes(:patient, :order, :invoice).order(created_at: :desc)
          scope = scope.where(status: params[:status]) if params[:status].present?
          scope = scope.where(template_key: params[:template_key]) if params[:template_key].present?
          scope = scope.where(patient_id: params[:patient_id]) if params[:patient_id].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |log| serialize_email_log(log) }, meta: meta)
        end

        def show
          log = ::EmailLog.includes(:patient, :order, :invoice).find(params[:id])
          render_success(data: serialize_email_log(log, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Email log not found", status: :not_found)
        end

        private

        def serialize_email_log(log, detailed: false)
          data = {
            id: log.id,
            status: log.status,
            template_key: log.template_key,
            patient_email: log.patient&.email,
            order_number: log.order&.id,
            invoice_number: log.invoice&.number,
            provider_message_id: log.provider_message_id,
            sent_at: log.sent_at,
            created_at: log.created_at
          }
          return data unless detailed

          data.merge(payload: log.payload)
        end
      end
    end
  end
end
