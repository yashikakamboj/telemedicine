module Api
  module V1
    module Dashboard
      class DiscountsController < BaseController
        before_action :require_admin!, only: %i[create update]
        before_action :set_discount, only: %i[show update]

        def index
          scope = ::Discount.order(created_at: :desc)
          scope = scope.where(active: ActiveModel::Type::Boolean.new.cast(params[:active])) if params[:active].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |record| serialize_discount(record) }, meta: meta)
        end

        def show
          render_success(data: serialize_discount(@discount, detailed: true))
        end

        def create
          discount = ::Discount.new(discount_params)
          if discount.save
            record_audit_event(action: "dashboard.discount_created", resource: discount, metadata: { code: discount.code })
            render_success(data: serialize_discount(discount, detailed: true), status: :created)
          else
            render_error(message: "Unable to create discount", details: discount.errors.full_messages)
          end
        end

        def update
          if @discount.update(discount_params)
            record_audit_event(action: "dashboard.discount_updated", resource: @discount, metadata: { code: @discount.code })
            render_success(data: serialize_discount(@discount, detailed: true))
          else
            render_error(message: "Unable to update discount", details: @discount.errors.full_messages)
          end
        end

        private

        def set_discount
          @discount = ::Discount.find(params[:id])
        rescue ActiveRecord::RecordNotFound
          return render_error(message: "Discount not found", status: :not_found)
        end

        def discount_params
          params.require(:discount).permit(:code, :kind, :amount_cents, :percent_value, :starts_at, :ends_at, :active, rules: {})
        end

        def serialize_discount(record, detailed: false)
          data = {
            id: record.id,
            code: record.code,
            kind: record.kind,
            amount_cents: record.amount_cents,
            percent_value: record.percent_value,
            starts_at: record.starts_at,
            ends_at: record.ends_at,
            active: record.active,
            created_at: record.created_at,
            updated_at: record.updated_at
          }
          return data unless detailed

          data.merge(
            rules: record.rules,
            package_count: record.package_discounts.count
          )
        end
      end
    end
  end
end
