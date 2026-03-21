module Api
  module V1
    class BaseController < ActionController::API
      private

      def render_success(data: nil, meta: {}, status: :ok)
        render json: {
          success: true,
          data: data,
          meta: meta,
          errors: []
        }, status: status
      end

      def render_error(message:, status: :unprocessable_entity, code: nil, details: nil)
        render json: {
          success: false,
          data: nil,
          meta: {},
          errors: [
            {
              message: message,
              code: code,
              details: details
            }.compact
          ]
        }, status: status
      end

      def paginate(scope)
        page = [params.fetch(:page, 1).to_i, 1].max
        per_page = [params.fetch(:per_page, 20).to_i, 100].min
        offset = (page - 1) * per_page

        total_count = scope.count
        records = scope.offset(offset).limit(per_page)

        meta = {
          page: page,
          per_page: per_page,
          total_count: total_count,
          total_pages: (total_count.to_f / per_page).ceil
        }

        [records, meta]
      end
    end
  end
end
