module Api
  module V1
    module Dashboard
      class PackagesController < BaseController
        before_action :require_admin!, only: %i[create update]
        before_action :set_package, only: %i[show update]

        def show
          render_success(data: serialize_package(@package, detailed: true))
        end

        def create
          package = ::Package.new
          persist_package!(package)

          record_audit_event(action: "dashboard.package_created", resource: package, metadata: { name: package.name })
          render_success(data: serialize_package(package, detailed: true), status: :created)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to create package", details: e.record.errors.full_messages)
        end

        def update
          persist_package!(@package)

          record_audit_event(action: "dashboard.package_updated", resource: @package, metadata: { name: @package.name })
          render_success(data: serialize_package(@package, detailed: true))
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to update package", details: e.record.errors.full_messages)
        end

        private

        def set_package
          @package = ::Package.includes(
            :discounts,
            :package_discounts,
            { thumbnail_attachment: :blob },
            { pharmacy: { thumbnail_attachment: :blob } },
            { package_items: { medication: { thumbnail_attachment: :blob } } }
          ).find(params[:id])
        rescue ActiveRecord::RecordNotFound
          return render_error(message: "Package not found", status: :not_found)
        end

        def package_params
          params.require(:package).permit(
            :name,
            :description,
            :service_type,
            :base_price_cents,
            :starter_package,
            :active,
            :pharmacy_id,
            :thumbnail,
            duration_prices_cents: {},
            items: [
              :id,
              :item_type,
              :title,
              :sku,
              :quantity,
              :is_primary,
              :position,
              :medication_id,
              :unit_price_cents,
              :_destroy,
              { metadata: {} }
            ],
            discount_assignments: [
              :id,
              :discount_id,
              :auto_applied,
              :priority,
              :active,
              :starts_at,
              :ends_at,
              :max_applications_per_order,
              :_destroy
            ]
          )
        end

        def persist_package!(package)
          payload = package_params
          item_payloads = Array(payload[:items]).map { |item| item.to_h.deep_symbolize_keys }
          discount_payloads = Array(payload[:discount_assignments]).map { |assignment| assignment.to_h.deep_symbolize_keys }

          package.assign_attributes(payload.except(:items, :discount_assignments, :base_price_cents, :thumbnail))

          validate_medication_references!(package: package, item_payloads: item_payloads)
          package.base_price_cents = compute_base_price_cents(item_payloads)
          package.duration_prices_cents = normalize_duration_prices(payload[:duration_prices_cents], package.base_price_cents)

          ::Package.transaction do
            package.save!
            attach_thumbnail!(package, payload[:thumbnail])
            sync_items!(package: package, item_payloads: item_payloads)
            sync_discounts!(package: package, discount_payloads: discount_payloads)
            package.reload
          end
        end

        def attach_thumbnail!(package, upload)
          return if upload.blank?

          package.thumbnail.purge if package.thumbnail.attached?
          package.thumbnail.attach(upload)
        end

        def validate_medication_references!(package:, item_payloads:)
          medication_ids = item_payloads
                           .reject { |item| ActiveModel::Type::Boolean.new.cast(item[:_destroy]) }
                           .map { |item| item[:medication_id].presence }
                           .compact
                           .uniq

          return if medication_ids.empty?

          known_medication_ids = ::Medication.where(id: medication_ids).pluck(:id)
          unknown_ids = medication_ids - known_medication_ids
          if unknown_ids.any?
            package.errors.add(:base, "Package contains unknown medications")
            raise ActiveRecord::RecordInvalid, package
          end

          pharmacy_id = package.pharmacy_id.presence
          if pharmacy_id.blank?
            package.errors.add(:pharmacy, "must be selected")
            raise ActiveRecord::RecordInvalid, package
          end

          allowed_ids = ::PharmacyMedication.where(pharmacy_id: pharmacy_id, active: true, medication_id: medication_ids).pluck(:medication_id)
          missing_ids = medication_ids - allowed_ids
          if missing_ids.any?
            names = ::Medication.where(id: missing_ids).order(:name).pluck(:name)
            package.errors.add(:base, "Selected pharmacy does not support: #{names.join(', ')}")
            raise ActiveRecord::RecordInvalid, package
          end
        end

        def sync_items!(package:, item_payloads:)
          current = package.package_items.index_by { |item| item.id.to_s }
          touched_ids = []

          item_payloads.each_with_index do |item_payload, index|
            destroy = ActiveModel::Type::Boolean.new.cast(item_payload[:_destroy])
            record = item_payload[:id].present? ? current[item_payload[:id].to_s] : package.package_items.build
            next if record.nil?

            if destroy
              record.destroy!
              next
            end

            medication = item_payload[:medication_id].present? ? ::Medication.find_by(id: item_payload[:medication_id]) : nil
            record.assign_attributes(
              item_type: item_payload[:item_type].presence || "medication",
              title: item_payload[:title].presence || medication&.name || "Package item",
              sku: item_payload[:sku],
              quantity: item_payload[:quantity].presence || 1,
              is_primary: ActiveModel::Type::Boolean.new.cast(item_payload[:is_primary]),
              position: item_payload[:position].presence || index,
              medication_id: item_payload[:medication_id].presence,
              unit_price_cents: item_payload[:unit_price_cents].presence || 0,
              metadata: item_payload[:metadata].is_a?(Hash) ? item_payload[:metadata] : {}
            )
            record.save!
            touched_ids << record.id
          end

          package.package_items.where.not(id: touched_ids).destroy_all if item_payloads.present?
        end

        def compute_base_price_cents(item_payloads)
          item_payloads
            .reject { |item| ActiveModel::Type::Boolean.new.cast(item[:_destroy]) }
            .sum do |item|
              quantity = [item[:quantity].to_i, 1].max
              unit_price_cents = [item[:unit_price_cents].to_i, 0].max
              quantity * unit_price_cents
            end
        end

        def normalize_duration_prices(raw_prices, fallback_base_price)
          out = {}
          source = raw_prices.respond_to?(:to_h) ? raw_prices.to_h : {}
          source.each do |month_key, cents_value|
            month = month_key.to_i
            cents = cents_value.to_i
            next if month <= 0
            next if cents.negative?

            out[month.to_s] = cents
          end
          out["1"] = fallback_base_price if out["1"].blank?
          out
        end

        def sync_discounts!(package:, discount_payloads:)
          current = package.package_discounts.index_by { |record| record.id.to_s }
          touched_ids = []

          discount_payloads.each do |payload|
            destroy = ActiveModel::Type::Boolean.new.cast(payload[:_destroy])
            record = payload[:id].present? ? current[payload[:id].to_s] : package.package_discounts.build
            next if record.nil?

            if destroy
              record.destroy!
              next
            end

            next if payload[:discount_id].blank?

            record.assign_attributes(
              discount_id: payload[:discount_id],
              auto_applied: ActiveModel::Type::Boolean.new.cast(payload[:auto_applied]),
              priority: payload[:priority].presence || 100,
              active: payload.key?(:active) ? ActiveModel::Type::Boolean.new.cast(payload[:active]) : true,
              starts_at: payload[:starts_at].presence,
              ends_at: payload[:ends_at].presence,
              max_applications_per_order: [payload[:max_applications_per_order].to_i, 1].max
            )
            record.save!
            touched_ids << record.id
          end

          package.package_discounts.where.not(id: touched_ids).destroy_all if discount_payloads.present?
        end

        def serialize_package(record, detailed: false)
          data = {
            id: record.id,
            name: record.name,
            description: record.description,
            service_type: record.service_type,
            base_price_cents: record.base_price_cents,
            duration_prices_cents: record.duration_prices_cents,
            starter_package: record.starter_package,
            active: record.active,
            pharmacy_id: record.pharmacy_id,
            pharmacy_name: record.pharmacy&.name,
            thumbnail_url: attachment_url(record.thumbnail),
            created_at: record.created_at,
            updated_at: record.updated_at
          }
          return data unless detailed

          data.merge(
            pharmacy: record.pharmacy && {
              id: record.pharmacy.id,
              name: record.pharmacy.name,
              thumbnail_url: attachment_url(record.pharmacy.thumbnail),
              fulfillment_mode: record.pharmacy.fulfillment_mode
            },
            discounts: record.package_discounts.includes(:discount).order(priority: :asc).map do |assignment|
              discount = assignment.discount
              {
                id: assignment.id,
                discount_id: assignment.discount_id,
                discount_code: discount&.code,
                discount_kind: discount&.kind,
                discount_amount_cents: discount&.amount_cents,
                discount_percent_value: discount&.percent_value,
                auto_applied: assignment.auto_applied,
                priority: assignment.priority,
                active: assignment.active,
                starts_at: assignment.starts_at,
                ends_at: assignment.ends_at,
                max_applications_per_order: assignment.max_applications_per_order
              }
            end,
            items: record.package_items.includes(:medication).order(:position).map do |item|
              {
                id: item.id,
                item_type: item.item_type,
                title: item.title,
                sku: item.sku,
                quantity: item.quantity,
                is_primary: item.is_primary,
                position: item.position,
                medication_id: item.medication_id,
                unit_price_cents: item.unit_price_cents,
                metadata: item.metadata,
                medication: item.medication && {
                  id: item.medication.id,
                  name: item.medication.name,
                  slug: item.medication.slug,
                  thumbnail_url: attachment_url(item.medication.thumbnail)
                }
              }
            end
          )
        end
      end
    end
  end
end
