class CreateServiceTypesAndAssignForms < ActiveRecord::Migration[7.1]
  class ServiceType < ApplicationRecord
    self.table_name = "service_types"
  end

  class IntakeFormTemplate < ApplicationRecord
    self.table_name = "intake_form_templates"
  end

  def up
    create_table :service_types, id: :uuid do |t|
      t.string :name, null: false
      t.string :slug, null: false
      t.text :description
      t.boolean :active, null: false, default: true
      t.integer :position, null: false, default: 100
      t.timestamps
    end

    add_index :service_types, :slug, unique: true
    add_index :service_types, %i[active position], name: "idx_service_types_active_position"

    add_reference :intake_form_templates, :service_type, type: :uuid, foreign_key: true

    weight_loss = ServiceType.create!(name: "Weight Loss", slug: "weight-loss", description: "Physician-guided weight management", position: 10)
    longevity = ServiceType.create!(name: "Longevity", slug: "longevity", description: "Healthy aging and longevity optimization", position: 20)
    skin = ServiceType.create!(name: "Skin", slug: "skin", description: "Dermatology and skin wellness", position: 30)

    IntakeFormTemplate.find_each do |form|
      target = case [form.slug.to_s, form.name.to_s].join(" ").downcase
               when /anti[\s-]?aging|longevity|nad/
                 longevity
               when /skin|derma/
                 skin
               else
                 weight_loss
               end
      form.update_columns(service_type_id: target.id)
    end

    change_column_null :intake_form_templates, :service_type_id, false
  end

  def down
    remove_index :intake_form_templates, :service_type_id if index_exists?(:intake_form_templates, :service_type_id)
    remove_reference :intake_form_templates, :service_type, foreign_key: true
    drop_table :service_types
  end
end
