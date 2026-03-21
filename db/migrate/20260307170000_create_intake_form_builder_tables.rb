class CreateIntakeFormBuilderTables < ActiveRecord::Migration[8.1]
  def change
    create_table :intake_form_templates, id: :uuid do |t|
      t.string :slug, null: false
      t.string :name, null: false
      t.text :description
      t.string :status, null: false, default: "draft"
      t.integer :version, null: false, default: 1
      t.jsonb :schema, null: false, default: {}
      t.jsonb :settings, null: false, default: {}
      t.jsonb :metadata, null: false, default: {}
      t.datetime :published_at
      t.uuid :created_by_user_id
      t.uuid :updated_by_user_id

      t.timestamps
    end

    add_index :intake_form_templates, :slug, unique: true
    add_index :intake_form_templates, :status
    add_index :intake_form_templates, [ :status, :updated_at ]

    add_foreign_key :intake_form_templates, :users, column: :created_by_user_id
    add_foreign_key :intake_form_templates, :users, column: :updated_by_user_id

    create_table :intake_form_sessions, id: :uuid do |t|
      t.references :intake_form_template, type: :uuid, null: false, foreign_key: true
      t.references :patient, type: :uuid, foreign_key: true
      t.integer :intake_form_version, null: false, default: 1
      t.string :status, null: false, default: "in_progress"
      t.string :access_token, null: false
      t.string :current_screen_id
      t.string :last_screen_id
      t.jsonb :answers, null: false, default: {}
      t.jsonb :calculations, null: false, default: {}
      t.jsonb :flags, null: false, default: []
      t.jsonb :warnings, null: false, default: []
      t.jsonb :gate_state, null: false, default: {}
      t.jsonb :metadata, null: false, default: {}
      t.datetime :submitted_at
      t.datetime :completed_at
      t.datetime :expires_at
      t.datetime :last_activity_at

      t.timestamps
    end

    add_index :intake_form_sessions, :access_token, unique: true
    add_index :intake_form_sessions, [ :intake_form_template_id, :status ], name: "idx_intake_form_sessions_template_status"
    add_index :intake_form_sessions, [ :patient_id, :created_at ], name: "idx_intake_form_sessions_patient_created"
  end
end
