module Api
  module V1
    module Dashboard
      class CatalogController < BaseController
        def index
          packages = ::Package.includes(:package_discounts, :discounts, { thumbnail_attachment: :blob }, { package_items: { medication: { thumbnail_attachment: :blob } }, pharmacy: %i[pharmacy_state_availabilities thumbnail_attachment] }).where(active: true).order(created_at: :desc)
          medications = ::Medication.where(active: true).with_attached_thumbnail.order(:name)
          pharmacies = ::Pharmacy.includes(:pharmacy_state_availabilities, pharmacy_medications: { medication: { thumbnail_attachment: :blob } }).with_attached_thumbnail.where(active: true).order(:name)

          render_success(data: {
            packages: packages.map do |pkg|
              {
                id: pkg.id,
                name: pkg.name,
                description: pkg.description,
                service_type: pkg.service_type,
                base_price_cents: pkg.base_price_cents,
                duration_prices_cents: pkg.duration_prices_cents,
                pharmacy_id: pkg.pharmacy_id,
                pharmacy: pkg.pharmacy&.name,
                pharmacy_thumbnail_url: attachment_url(pkg.pharmacy&.thumbnail),
                thumbnail_url: attachment_url(pkg.thumbnail),
                discount_count: pkg.package_discounts.where(active: true).count,
                items: pkg.package_items.order(:position).map do |item|
                  {
                    id: item.id,
                    item_type: item.item_type,
                    title: item.title,
                    sku: item.sku,
                    quantity: item.quantity,
                    is_primary: item.is_primary,
                    medication_id: item.medication_id,
                    medication_name: item.medication&.name,
                    medication_thumbnail_url: attachment_url(item.medication&.thumbnail),
                    unit_price_cents: item.unit_price_cents
                  }
                end
              }
            end,
            medications: medications.map { |m| { id: m.id, name: m.name, slug: m.slug, description: m.description, thumbnail_url: attachment_url(m.thumbnail) } },
            pharmacies: pharmacies.map do |pharmacy|
              {
                id: pharmacy.id,
                name: pharmacy.name,
                description: pharmacy.description,
                fulfillment_mode: pharmacy.fulfillment_mode,
                thumbnail_url: attachment_url(pharmacy.thumbnail),
                medication_ids: pharmacy.pharmacy_medications.where(active: true).pluck(:medication_id),
                states: pharmacy.pharmacy_state_availabilities.where(available: true).pluck(:state_code).sort
              }
            end
          })
        end
      end
    end
  end
end
