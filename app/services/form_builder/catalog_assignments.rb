module FormBuilder
  class CatalogAssignments
    UUID_REGEX = /\A[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/i

    def initialize(template:)
      @template = template
      @settings = template.settings.to_h.deep_stringify_keys
      @assignments = @settings.fetch("catalog_assignments", {}).to_h.deep_stringify_keys
    end

    def package_ids
      @package_ids ||= sanitize_uuid_array(@assignments["package_ids"])
    end

    def medication_ids
      @medication_ids ||= sanitize_uuid_array(@assignments["medication_ids"])
    end

    def upsell_item_ids
      @upsell_item_ids ||= sanitize_uuid_array(@assignments["upsell_item_ids"])
    end

    def package_allowed?(package_id)
      return false if package_id.to_s.blank?
      return false if package_ids.empty?

      ::Package.where(active: true, id: package_id).where(id: package_ids).exists?
    end

    def medication_allowed?(medication_id)
      return false if medication_id.to_s.blank?
      return false if medication_ids.empty?

      ::Medication.where(active: true, id: medication_id).where(id: medication_ids).exists?
    end

    def upsell_item_allowed?(upsell_item_id, selected_package_id: nil)
      return false if upsell_item_id.to_s.blank?

      upsell_scope(selected_package_id: selected_package_id).where(id: upsell_item_id).exists?
    end

    def upsell_items_payload(selected_item_ids:, selected_package_id: nil)
      ids = sanitize_uuid_array(selected_item_ids)
      return [] if ids.empty?

      allowed = upsell_scope(selected_package_id: selected_package_id).where(id: ids).to_a
      by_id = allowed.index_by(&:id)

      ids.filter_map do |id|
        item = by_id[id]
        next unless item

        {
          "package_id" => item.package_id,
          "medication_id" => item.medication_id,
          "item_type" => item.item_type,
          "title" => item.title,
          "sku" => item.sku,
          "quantity" => item.quantity,
          "unit_price_cents" => item.unit_price_cents
        }
      end
    end

    def catalog_payload(state_code:, selected_package_id:)
      normalized_state = state_code.to_s.upcase.presence

      {
        assignments: {
          package_ids: package_ids,
          medication_ids: medication_ids,
          upsell_item_ids: upsell_item_ids
        },
        packages: package_scope.map { |package| serialize_package(package, normalized_state) },
        medications: medication_scope.map { |medication| serialize_medication(medication) },
        upsell_items: upsell_scope(selected_package_id: selected_package_id).map { |item| serialize_upsell_item(item) }
      }
    end

    private

    def package_scope
      return ::Package.none if package_ids.empty?

      scope = ::Package.includes(:package_items, pharmacy: :pharmacy_state_availabilities)
                       .where(active: true)
      scope = scope.where(id: package_ids)
      scope.order(:name)
    end

    def medication_scope
      return ::Medication.none if medication_ids.empty?

      scope = ::Medication.where(active: true)
      scope = scope.where(id: medication_ids)
      scope.order(:name)
    end

    def upsell_scope(selected_package_id:)
      return ::PackageItem.none if upsell_item_ids.empty? && package_ids.empty?

      scope = ::PackageItem.joins(:package)
                           .includes(:medication)
                           .where(item_type: "addon", packages: { active: true })

      if upsell_item_ids.any?
        scope = scope.where(id: upsell_item_ids)
      else
        scope = scope.where(package_id: package_ids)
      end

      selected = selected_package_id.to_s
      if selected.present? && selected.match?(UUID_REGEX)
        scope = scope.where(package_id: selected)
      end

      scope.order(:position, :title)
    end

    def serialize_package(package, state_code)
      {
        id: package.id,
        name: package.name,
        service_type: package.service_type,
        base_price_cents: package.base_price_cents,
        starter_package: package.starter_package,
        available_in_state: package_available_in_state?(package, state_code),
        pharmacy: package.pharmacy && {
          id: package.pharmacy.id,
          name: package.pharmacy.name
        },
        items: package.package_items.sort_by(&:position).map do |item|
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

    def package_available_in_state?(package, state_code)
      return true if state_code.blank?
      return true if package.pharmacy.blank?

      availabilities = package.pharmacy.pharmacy_state_availabilities
      return true if availabilities.blank?

      availabilities.any? do |entry|
        entry.state_code.to_s.upcase == state_code && entry.available == true
      end
    end

    def serialize_medication(medication)
      {
        id: medication.id,
        name: medication.name,
        slug: medication.slug
      }
    end

    def serialize_upsell_item(item)
      {
        id: item.id,
        package_id: item.package_id,
        medication_id: item.medication_id,
        item_type: item.item_type,
        title: item.title,
        sku: item.sku,
        quantity: item.quantity,
        unit_price_cents: item.unit_price_cents,
        medication: item.medication && {
          id: item.medication.id,
          name: item.medication.name,
          slug: item.medication.slug
        }
      }
    end

    def sanitize_uuid_array(value)
      items = case value
              when Array
                value
              when nil
                []
              else
                value.to_s.split(",")
              end

      items.map(&:to_s).map(&:strip).select { |item| item.match?(UUID_REGEX) }.uniq
    end
  end
end
