module Api
  module V1
    module Dashboard
      class TasksController < BaseController
        def index
          scope = ::Task.includes(:assigned_to_user, :created_by_user).order(created_at: :desc)
          scope = scope.where(status: params[:status]) if params[:status].present?
          scope = scope.where(assigned_to_user_id: params[:assigned_to_user_id]) if params[:assigned_to_user_id].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |task| serialize_task(task) }, meta: meta)
        end

        def create
          task = ::Task.new(task_params)
          task.created_by_user_id = current_user.id

          if task.save
            record_audit_event(
              action: "dashboard.task_created",
              resource: task,
              metadata: { status: task.status, assigned_to_user_id: task.assigned_to_user_id }
            )
            render_success(data: serialize_task(task), status: :created)
          else
            render_error(message: "Unable to create task", details: task.errors.full_messages)
          end
        end

        def update
          task = ::Task.find(params[:id])
          if task.update(task_params)
            record_audit_event(
              action: "dashboard.task_updated",
              resource: task,
              metadata: { status: task.status, assigned_to_user_id: task.assigned_to_user_id }
            )
            render_success(data: serialize_task(task))
          else
            render_error(message: "Unable to update task", details: task.errors.full_messages)
          end
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Task not found", status: :not_found)
        end

        private

        def task_params
          params.require(:task).permit(
            :title,
            :body,
            :status,
            :priority,
            :assigned_to_user_id,
            :taskable_type,
            :taskable_id,
            :due_at,
            :active,
            metadata: {}
          )
        end

        def serialize_task(task)
          {
            id: task.id,
            title: task.title,
            body: task.body,
            status: task.status,
            priority: task.priority,
            assigned_to_user_id: task.assigned_to_user_id,
            assigned_to_name: task.assigned_to_user&.email,
            created_by_user_id: task.created_by_user_id,
            taskable_type: task.taskable_type,
            taskable_id: task.taskable_id,
            due_at: task.due_at,
            active: task.active,
            metadata: task.metadata,
            created_at: task.created_at
          }
        end
      end
    end
  end
end
