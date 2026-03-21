module Api
  module V1
    module Dashboard
      class SummaryController < BaseController
        def index
          now = Time.current

          form_requests = ::FormRequest.all
          follow_up_forms = ::FollowUpForm.all
          orders = ::Order.all
          tasks = ::Task.all
          invoices = ::Invoice.all

          render_success(data: {
            generated_at: now.iso8601,
            kpis: {
              pending_form_requests: form_requests.where(status: "pending").count,
              pending_follow_up_forms: follow_up_forms.where(status: "pending").count,
              pending_orders: orders.where(status: %w[draft pending processing]).count,
              open_tasks: tasks.where.not(status: %w[completed canceled closed]).count,
              submissions_today: form_requests.where(submitted_at: now.beginning_of_day..now.end_of_day).count,
              paid_invoices_30d_cents: invoices.where(status: "paid").where(created_at: 30.days.ago..now).sum(:amount_paid_cents)
            },
            queues: {
              form_requests_by_status: tally_by_status(form_requests),
              follow_up_forms_by_status: tally_by_status(follow_up_forms),
              orders_by_status: tally_by_status(orders),
              tasks_by_status: tally_by_status(tasks)
            },
            mine: {
              assigned_tasks: tasks.where(assigned_to_user_id: current_user.id).where.not(status: %w[completed canceled closed]).count,
              reviewed_form_requests: form_requests.where(reviewed_by_user_id: current_user.id).count
            }
          })
        end

        private

        def tally_by_status(scope)
          scope.group(:status).count
        end
      end
    end
  end
end
