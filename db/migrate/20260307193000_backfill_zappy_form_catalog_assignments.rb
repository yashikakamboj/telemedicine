class BackfillZappyFormCatalogAssignments < ActiveRecord::Migration[8.1]
  TARGET_SLUGS = %w[weight-loss anti-aging strength-recovery].freeze

  def up
    package_ids = Package.where(active: true).order(:name).pluck(:id)
    medication_ids = Medication.where(active: true).order(:name).pluck(:id)
    upsell_item_ids = PackageItem.joins(:package)
                                 .where(item_type: "addon", packages: { active: true })
                                 .order(:position, :title)
                                 .pluck(:id)

    IntakeFormTemplate.where(slug: TARGET_SLUGS).find_each do |form|
      settings = form.settings.to_h.deep_stringify_keys
      settings["catalog_assignments"] = {
        "package_ids" => package_ids,
        "medication_ids" => medication_ids,
        "upsell_item_ids" => upsell_item_ids
      }
      form.update_columns(settings: settings, updated_at: Time.current)
    end
  end

  def down
    IntakeFormTemplate.where(slug: TARGET_SLUGS).find_each do |form|
      settings = form.settings.to_h.deep_stringify_keys
      settings.delete("catalog_assignments")
      form.update_columns(settings: settings, updated_at: Time.current)
    end
  end
end
