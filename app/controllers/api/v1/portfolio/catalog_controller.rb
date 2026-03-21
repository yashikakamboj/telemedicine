module Api
  module V1
    module Portfolio
      class CatalogController < BaseController
        def index
          state_code = params[:state_code].to_s.upcase.presence

          packages = ::Package.includes(package_items: :medication, pharmacy: :pharmacy_state_availabilities)
                             .where(active: true)
                             .order(created_at: :desc)

          data = packages.map do |package|
            available_in_state = if state_code.present?
                                   package.pharmacy&.pharmacy_state_availabilities&.exists?(state_code: state_code, available: true)
                                 else
                                   true
                                 end

            {
              id: package.id,
              name: package.name,
              service_type: package.service_type,
              base_price_cents: package.base_price_cents,
              starter_package: package.starter_package,
              available_in_state: available_in_state,
              pharmacy: package.pharmacy && {
                id: package.pharmacy.id,
                name: package.pharmacy.name
              },
              items: package.package_items.order(:position).map do |item|
                {
                  id: item.id,
                  title: item.title,
                  item_type: item.item_type,
                  is_primary: item.is_primary,
                  quantity: item.quantity,
                  unit_price_cents: item.unit_price_cents,
                  medication: item.medication && {
                    id: item.medication.id,
                    name: item.medication.name,
                    slug: item.medication.slug
                  }
                }
              end
            }
          end

          render_success(data: data, meta: { state_code: state_code })
        end
      end
    end
  end
end
