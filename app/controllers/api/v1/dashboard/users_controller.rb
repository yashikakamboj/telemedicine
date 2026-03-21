module Api
  module V1
    module Dashboard
      class UsersController < BaseController
        def index
          scope = ::User.includes(:roles).order(created_at: :desc)
          scope = scope.where(active: ActiveModel::Type::Boolean.new.cast(params[:active])) if params[:active].present?
          if params[:q].present?
            query = "%#{params[:q].strip}%"
            scope = scope.where("email ILIKE ? OR first_name ILIKE ? OR last_name ILIKE ?", query, query, query)
          end

          records, meta = paginate(scope)
          render_success(data: records.map { |user| serialize_user(user) }, meta: meta)
        end

        def show
          user = ::User.includes(:roles, :created_tasks, :assigned_tasks).find(params[:id])
          render_success(data: serialize_user(user, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "User not found", status: :not_found)
        end

        private

        def serialize_user(user, detailed: false)
          data = {
            id: user.id,
            email: user.email,
            first_name: user.first_name,
            last_name: user.last_name,
            phone: user.phone,
            active: user.active,
            roles: user.roles.pluck(:name),
            last_login_at: user.last_login_at,
            created_at: user.created_at
          }
          return data unless detailed

          data.merge(
            metrics: {
              created_tasks: user.created_tasks.count,
              assigned_tasks: user.assigned_tasks.count,
              open_assigned_tasks: user.assigned_tasks.where.not(status: %w[done completed canceled closed]).count,
              reviewed_form_requests: user.reviewed_form_requests.count,
              reviewed_follow_up_forms: user.reviewed_follow_up_forms.count
            }
          )
        end
      end
    end
  end
end
