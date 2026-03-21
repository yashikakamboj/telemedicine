module Api
  module V1
    module Patient
      class SubscriptionsController < BaseController
        def index
          records, meta = paginate(current_patient.subscriptions.includes(:subscription_items, :package).order(created_at: :desc))
          render_success(data: records.map { |record| serialize_subscription(record) }, meta: meta)
        end

        def show
          subscription = current_patient.subscriptions.includes(:subscription_items, :package).find(params[:id])
          render_success(data: serialize_subscription(subscription, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Subscription not found", status: :not_found)
        end

        private

        def serialize_subscription(subscription, detailed: false)
          data = {
            id: subscription.id,
            status: subscription.status,
            next_billing_at: subscription.next_billing_at,
            package_name: subscription.package&.name,
            created_at: subscription.created_at
          }
          return data unless detailed

          data.merge(
            metadata: subscription.metadata,
            items: subscription.subscription_items.order(created_at: :asc).map do |item|
              {
                id: item.id,
                item_type: item.item_type,
                is_primary: item.is_primary,
                quantity: item.quantity,
                unit_price_cents: item.unit_price_cents,
                interval_unit: item.interval_unit,
                interval_count: item.interval_count,
                package_id: item.package_id,
                medication_id: item.medication_id
              }
            end
          )
        end
      end
    end
  end
end
