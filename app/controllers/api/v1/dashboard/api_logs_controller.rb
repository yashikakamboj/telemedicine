module Api
  module V1
    module Dashboard
      class ApiLogsController < BaseController
        def index
          scope = ::ApiLog.order(created_at: :desc)
          scope = scope.where(kind: params[:kind]) if params[:kind].present?
          scope = scope.where(provider: params[:provider]) if params[:provider].present?
          scope = scope.where(status_code: params[:status_code]) if params[:status_code].present?
          scope = scope.where("endpoint ILIKE ?", "%#{params[:endpoint].strip}%") if params[:endpoint].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |log| serialize_api_log(log) }, meta: meta)
        end

        def show
          log = ::ApiLog.find(params[:id])
          render_success(data: serialize_api_log(log, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "API log not found", status: :not_found)
        end

        private

        def serialize_api_log(log, detailed: false)
          data = {
            id: log.id,
            kind: log.kind,
            provider: log.provider,
            endpoint: log.endpoint,
            status_code: log.status_code,
            latency_ms: log.latency_ms,
            request_id: log.request_id,
            created_at: log.created_at
          }
          return data unless detailed

          data.merge(
            idempotency_key: log.idempotency_key,
            request_payload: log.request_payload,
            response_payload: log.response_payload
          )
        end
      end
    end
  end
end
