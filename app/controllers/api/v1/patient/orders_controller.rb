module Api
  module V1
    module Patient
      class OrdersController < BaseController
        def index
          records, meta = paginate(current_patient.orders.includes(:order_items, :pharmacy).order(created_at: :desc))
          render_success(data: records.map { |order| serialize_order(order) }, meta: meta)
        end

        def show
          order = current_patient.orders.includes(:order_items, :order_dispatches, :pharmacy).find(params[:id])
          render_success(data: serialize_order(order, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Order not found", status: :not_found)
        end

        private

        def serialize_order(order, detailed: false)
          data = {
            id: order.id,
            status: order.status,
            fulfillment_status: order.fulfillment_status,
            currency: order.currency,
            total_cents: order.total_cents,
            placed_at: order.placed_at,
            pharmacy_name: order.pharmacy&.name
          }

          return data unless detailed

          data.merge(
            metadata: order.metadata,
            items: order.order_items.order(created_at: :asc).map do |item|
              {
                id: item.id,
                item_type: item.item_type,
                is_primary: item.is_primary,
                title: item.title_snapshot,
                quantity: item.quantity,
                total_cents: item.total_cents,
                metadata: item.metadata
              }
            end,
            dispatches: order.order_dispatches.order(created_at: :desc).map do |dispatch|
              {
                status: dispatch.status,
                external_order_id: dispatch.external_order_id,
                dispatched_at: dispatch.dispatched_at
              }
            end
          )
        end
      end
    end
  end
end
