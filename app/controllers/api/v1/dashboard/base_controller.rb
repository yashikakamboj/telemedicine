module Api
  module V1
    module Dashboard
      class BaseController < Api::V1::BaseController
        include Rails.application.routes.url_helpers

        before_action :authenticate_user!
        before_action :authorize_dashboard_access!

        private

        def authenticate_user!
          token = Auth::BearerToken.from_request(request)
          payload = token.present? ? Auth::TokenService.verify!(token) : nil
          @current_user = payload&.fetch("type", nil) == "user" ? ::User.find_by(id: payload["sub"]) : nil

          if @current_user.blank? && (Rails.env.development? || Rails.env.test?)
            # Legacy fallback for local testing in non-production environments.
            user_id = request.headers["X-User-Id"].presence || params[:user_id]
            @current_user = ::User.find_by(id: user_id)
          end
          return if @current_user

          render_error(message: "Unauthorized dashboard access", status: :unauthorized, code: "unauthorized")
        rescue Auth::TokenService::Error => e
          render_error(message: e.message, status: :unauthorized, code: "invalid_token")
        end

        def current_user
          @current_user
        end

        def authorize_dashboard_access!
          unless current_user&.active? && current_user.has_any_role?("admin", "consultant")
            return render_error(message: "Forbidden", status: :forbidden, code: "forbidden")
          end
        end

        def require_any_role!(*roles)
          return if current_user&.has_any_role?(*roles)

          render_error(message: "Forbidden", status: :forbidden, code: "forbidden")
        end

        def require_admin!
          require_any_role!("admin")
        end

        def record_audit_event(action:, resource:, metadata: {})
          resource_type = resource.is_a?(Class) ? resource.name : resource.class.name
          resource_id = resource.respond_to?(:id) ? resource.id : nil

          AuditEvent.create!(
            actor_user: current_user,
            action: action,
            resource_type: resource_type,
            resource_id: resource_id,
            metadata: metadata.presence || {},
            request_id: request.request_id,
            ip_address: request.remote_ip,
            occurred_at: Time.current
          )
        rescue StandardError => e
          Rails.logger.warn("audit_event_failed action=#{action} error=#{e.class} #{e.message}")
        end

        def attachment_url(attachment)
          return nil unless attachment&.attached?

          rails_blob_path(attachment, only_path: true)
        end
      end
    end
  end
end
