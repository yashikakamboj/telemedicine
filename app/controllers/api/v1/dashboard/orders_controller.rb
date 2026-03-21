module Api
  module V1
    module Dashboard
      class OrdersController < BaseController
        def index
          scope = ::Order.includes(:patient, :order_items, :pharmacy).order(created_at: :desc)
          scope = scope.where(status: params[:status]) if params[:status].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |order| serialize_order(order) }, meta: meta)
        end

        def show
          order = ::Order.includes(:order_items, :order_dispatches, :patient, :pharmacy).find(params[:id])
          render_success(data: serialize_order(order, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Order not found", status: :not_found)
        end

        def create
          payload = order_payload_params
          order = ::Orders::UpsertService.create!(payload:, current_user:)

          PharmacyDispatchJob.perform_later(order.id) if payload[:auto_dispatch] == true

          record_audit_event(
            action: "dashboard.order_created",
            resource: order,
            metadata: {
              patient_id: order.patient_id,
              item_count: order.order_items.size,
              total_cents: order.total_cents
            }
          )

          render_success(data: serialize_order(order.reload, detailed: true), status: :created)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to create order", details: e.record.errors.full_messages)
        end

        def update
          payload = order_payload_params
          order = ::Order.find(params[:id])
          updated_order = ::Orders::UpsertService.update!(order:, payload:, current_user:)

          PharmacyDispatchJob.perform_later(updated_order.id) if payload[:auto_dispatch] == true

          record_audit_event(
            action: "dashboard.order_updated",
            resource: updated_order,
            metadata: {
              patient_id: updated_order.patient_id,
              item_count: updated_order.order_items.size,
              total_cents: updated_order.total_cents
            }
          )

          render_success(data: serialize_order(updated_order, detailed: true))
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Order not found", status: :not_found)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to update order", details: e.record.errors.full_messages)
        end

        def dispatch_order
          order = ::Order.find(params[:id])
          force = ActiveModel::Type::Boolean.new.cast(params[:force])

          PharmacyDispatchJob.perform_later(order.id, force: force)

          record_audit_event(
            action: "dashboard.order_dispatch_queued",
            resource: order,
            metadata: { force: force }
          )

          render_success(data: {
            id: order.id,
            dispatch_queued: true,
            force: force
          })
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Order not found", status: :not_found)
        end

        private

        def order_payload_params
          params.require(:order).permit(
            :patient_id,
            :form_request_id,
            :follow_up_form_id,
            :renewal_request_id,
            :subscription_id,
            :pharmacy_id,
            :status,
            :fulfillment_status,
            :currency,
            :discount_code,
            :state_code,
            :auto_dispatch,
            :subtotal_cents,
            :discount_cents,
            :tax_cents,
            :shipping_cents,
            :total_cents,
            :placed_at,
            metadata: {},
            items: [
              :package_id,
              :medication_id,
              :parent_order_item_id,
              :item_type,
              :is_primary,
              :sku_snapshot,
              :title_snapshot,
              :quantity,
              :unit_price_cents,
              :discount_cents,
              :total_cents,
              { metadata: {} }
            ]
          )
        end

        def serialize_order(order, detailed: false)
          profile = order.patient&.profile_data.to_h || {}
          data = {
            id: order.id,
            patient_id: order.patient_id,
            patient_name: [profile["first_name"], profile["last_name"]].compact.join(" ").strip.presence,
            patient_email: order.patient&.email,
            patient_phone: order.patient&.phone,
            pharmacy_id: order.pharmacy_id,
            pharmacy_name: order.pharmacy&.name,
            status: order.status,
            fulfillment_status: order.fulfillment_status,
            total_cents: order.total_cents,
            placed_at: order.placed_at,
            created_at: order.created_at
          }
          return data unless detailed

          data.merge(
            metadata: order.metadata,
            order_items: order.order_items.order(created_at: :asc).map do |item|
              {
                id: item.id,
                item_type: item.item_type,
                is_primary: item.is_primary,
                title_snapshot: item.title_snapshot,
                sku_snapshot: item.sku_snapshot,
                package_id: item.package_id,
                medication_id: item.medication_id,
                quantity: item.quantity,
                unit_price_cents: item.unit_price_cents,
                discount_cents: item.discount_cents,
                total_cents: item.total_cents,
                metadata: item.metadata
              }
            end,
            dispatches: order.order_dispatches.order(created_at: :desc).map do |dispatch|
              {
                id: dispatch.id,
                status: dispatch.status,
                external_order_id: dispatch.external_order_id,
                attempt_count: dispatch.attempt_count,
                dispatched_at: dispatch.dispatched_at,
                last_error: dispatch.last_error
              }
            end
          )
        end
      end
    end
  end
end
