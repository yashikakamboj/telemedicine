class CreateTelemedicineCoreSchema < ActiveRecord::Migration[8.1]
  def change
    enable_extension "pgcrypto"
    enable_extension "citext"

    create_table :users, id: :uuid do |t|
      t.citext :email, null: false
      t.string :password_digest, null: false
      t.string :first_name, null: false
      t.string :last_name, null: false
      t.string :phone
      t.boolean :active, null: false, default: true
      t.datetime :last_login_at
      t.timestamps
    end
    add_index :users, :email, unique: true

    create_table :roles, id: :uuid do |t|
      t.string :name, null: false
      t.string :description
      t.timestamps
    end
    add_index :roles, :name, unique: true

    create_table :user_roles, id: :uuid do |t|
      t.references :user, null: false, type: :uuid, foreign_key: true
      t.references :role, null: false, type: :uuid, foreign_key: true
      t.timestamps
    end
    add_index :user_roles, %i[user_id role_id], unique: true

    create_table :patients, id: :uuid do |t|
      t.string :external_patient_id
      t.citext :email, null: false
      t.string :phone
      t.date :date_of_birth
      t.string :sex_at_birth
      t.string :status, null: false, default: "active"
      t.jsonb :profile_data, null: false, default: {}
      t.jsonb :preferences, null: false, default: {}
      t.timestamps
    end
    add_index :patients, :external_patient_id, unique: true
    add_index :patients, :email
    add_index :patients, :status

    create_table :patient_addresses, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.string :address_type, null: false, default: "shipping"
      t.string :line1, null: false
      t.string :line2
      t.string :city, null: false
      t.string :state_code, null: false
      t.string :postal_code, null: false
      t.string :country_code, null: false, default: "US"
      t.boolean :is_primary, null: false, default: false
      t.boolean :active, null: false, default: true
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :patient_addresses, :patient_id, unique: true,
              where: "is_primary = true AND active = true",
              name: "idx_patient_addresses_one_primary"

    create_table :states, id: false do |t|
      t.string :code, null: false, primary_key: true
      t.string :name, null: false
      t.boolean :active, null: false, default: true
      t.timestamps
    end

    create_table :tags, id: :uuid do |t|
      t.string :name, null: false
      t.string :category
      t.timestamps
    end
    add_index :tags, :name, unique: true

    create_table :patient_tags, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.references :tag, null: false, type: :uuid, foreign_key: true
      t.timestamps
    end
    add_index :patient_tags, %i[patient_id tag_id], unique: true

    create_table :medications, id: :uuid do |t|
      t.string :name, null: false
      t.string :slug, null: false
      t.string :strength
      t.string :form
      t.boolean :active, null: false, default: true
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :medications, :slug, unique: true

    create_table :pharmacies, id: :uuid do |t|
      t.string :name, null: false
      t.boolean :active, null: false, default: true
      t.string :fulfillment_mode, null: false, default: "api"
      t.string :api_base_url
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :pharmacies, :name, unique: true

    create_table :pharmacy_medications, id: :uuid do |t|
      t.references :pharmacy, null: false, type: :uuid, foreign_key: true
      t.references :medication, null: false, type: :uuid, foreign_key: true
      t.boolean :active, null: false, default: true
      t.jsonb :rules, null: false, default: {}
      t.timestamps
    end
    add_index :pharmacy_medications, %i[pharmacy_id medication_id], unique: true

    create_table :pharmacy_state_availabilities, id: :uuid do |t|
      t.references :pharmacy, null: false, type: :uuid, foreign_key: true
      t.string :state_code, null: false
      t.boolean :available, null: false, default: true
      t.string :reason_code
      t.jsonb :rules, null: false, default: {}
      t.timestamps
    end
    add_foreign_key :pharmacy_state_availabilities, :states, column: :state_code, primary_key: :code
    add_index :pharmacy_state_availabilities, %i[pharmacy_id state_code], unique: true,
              name: "idx_pharmacy_state_availability_unique"

    create_table :medication_state_availabilities, id: :uuid do |t|
      t.references :medication, null: false, type: :uuid, foreign_key: true
      t.string :state_code, null: false
      t.boolean :available, null: false, default: true
      t.string :reason_code
      t.jsonb :rules, null: false, default: {}
      t.timestamps
    end
    add_foreign_key :medication_state_availabilities, :states, column: :state_code, primary_key: :code
    add_index :medication_state_availabilities, %i[medication_id state_code], unique: true,
              name: "idx_medication_state_availability_unique"

    create_table :packages, id: :uuid do |t|
      t.string :name, null: false
      t.string :service_type, null: false, default: "weight_loss"
      t.references :pharmacy, type: :uuid, foreign_key: true
      t.boolean :starter_package, null: false, default: false
      t.boolean :active, null: false, default: true
      t.integer :base_price_cents, null: false, default: 0
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :packages, :active

    create_table :package_items, id: :uuid do |t|
      t.references :package, null: false, type: :uuid, foreign_key: true
      t.references :medication, type: :uuid, foreign_key: true
      t.string :item_type, null: false, default: "medication"
      t.string :sku
      t.string :title, null: false
      t.integer :quantity, null: false, default: 1
      t.string :unit
      t.integer :position, null: false, default: 0
      t.boolean :is_primary, null: false, default: false
      t.integer :unit_price_cents, null: false, default: 0
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :package_items, :sku
    add_index :package_items, %i[package_id is_primary], unique: true,
              where: "is_primary = true",
              name: "idx_package_items_one_primary"

    create_table :discounts, id: :uuid do |t|
      t.string :code, null: false
      t.string :kind, null: false
      t.integer :amount_cents
      t.decimal :percent_value, precision: 6, scale: 3
      t.datetime :starts_at
      t.datetime :ends_at
      t.boolean :active, null: false, default: true
      t.jsonb :rules, null: false, default: {}
      t.timestamps
    end
    add_index :discounts, :code, unique: true

    create_table :package_discounts, id: :uuid do |t|
      t.references :package, null: false, type: :uuid, foreign_key: true
      t.references :discount, null: false, type: :uuid, foreign_key: true
      t.boolean :auto_applied, null: false, default: false
      t.integer :priority, null: false, default: 100
      t.timestamps
    end
    add_index :package_discounts, %i[package_id discount_id], unique: true

    create_table :pricing_rules, id: :uuid do |t|
      t.string :name, null: false
      t.boolean :active, null: false, default: true
      t.integer :priority, null: false, default: 100
      t.jsonb :conditions, null: false, default: {}
      t.jsonb :actions, null: false, default: {}
      t.timestamps
    end

    create_table :subscriptions, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.references :package, type: :uuid, foreign_key: true
      t.string :status, null: false, default: "active"
      t.datetime :start_at, null: false
      t.datetime :next_billing_at
      t.datetime :cancel_at
      t.datetime :canceled_at
      t.string :cancellation_reason
      t.references :created_by_user, type: :uuid, foreign_key: { to_table: :users }
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :subscriptions, %i[patient_id status]
    add_index :subscriptions, :next_billing_at

    create_table :subscription_items, id: :uuid do |t|
      t.references :subscription, null: false, type: :uuid, foreign_key: true
      t.references :package, type: :uuid, foreign_key: true
      t.references :medication, type: :uuid, foreign_key: true
      t.string :item_type, null: false, default: "package"
      t.integer :quantity, null: false, default: 1
      t.integer :unit_price_cents, null: false, default: 0
      t.boolean :is_primary, null: false, default: false
      t.string :interval_unit, null: false, default: "month"
      t.integer :interval_count, null: false, default: 1
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :subscription_items, %i[subscription_id is_primary], unique: true,
              where: "is_primary = true",
              name: "idx_subscription_items_one_primary"

    create_table :form_requests, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.references :subscription, type: :uuid, foreign_key: true
      t.references :package, type: :uuid, foreign_key: true
      t.references :pharmacy, type: :uuid, foreign_key: true
      t.references :reviewed_by_user, type: :uuid, foreign_key: { to_table: :users }
      t.string :request_type, null: false, default: "initial"
      t.string :status, null: false, default: "pending"
      t.datetime :submitted_at
      t.datetime :reviewed_at
      t.jsonb :form_data, null: false, default: {}
      t.jsonb :derived_data, null: false, default: {}
      t.text :clinical_notes
      t.text :message_to_patient
      t.text :contraindications
      t.boolean :flagged, null: false, default: false
      t.timestamps
    end
    add_index :form_requests, %i[patient_id status]

    create_table :follow_up_forms, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.references :form_request, type: :uuid, foreign_key: true
      t.references :subscription, type: :uuid, foreign_key: true
      t.references :reviewed_by_user, type: :uuid, foreign_key: { to_table: :users }
      t.string :status, null: false, default: "pending"
      t.datetime :submitted_at
      t.datetime :reviewed_at
      t.jsonb :form_data, null: false, default: {}
      t.jsonb :derived_data, null: false, default: {}
      t.text :clinical_notes
      t.text :message_to_patient
      t.boolean :flagged, null: false, default: false
      t.timestamps
    end
    add_index :follow_up_forms, %i[patient_id status]

    create_table :ai_prompts, id: :uuid do |t|
      t.string :name, null: false
      t.string :target_type, null: false
      t.integer :version, null: false, default: 1
      t.text :prompt_template, null: false
      t.boolean :active, null: false, default: true
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :ai_prompts, %i[target_type name version], unique: true, name: "idx_ai_prompts_unique_version"

    create_table :ai_prompt_bindings, id: :uuid do |t|
      t.references :ai_prompt, null: false, type: :uuid, foreign_key: true
      t.string :target_type, null: false
      t.string :output_key, null: false
      t.jsonb :input_paths, null: false, default: []
      t.jsonb :output_schema, null: false, default: {}
      t.integer :priority, null: false, default: 100
      t.boolean :active, null: false, default: true
      t.timestamps
    end
    add_index :ai_prompt_bindings, %i[target_type output_key], unique: true, name: "idx_ai_prompt_bindings_target_key"

    create_table :ai_runs, id: :uuid do |t|
      t.references :ai_prompt, null: false, type: :uuid, foreign_key: true
      t.string :target_type, null: false
      t.uuid :target_id, null: false
      t.string :status, null: false, default: "pending"
      t.jsonb :input_snapshot, null: false, default: {}
      t.jsonb :output_payload, null: false, default: {}
      t.integer :prompt_tokens
      t.integer :completion_tokens
      t.integer :total_tokens
      t.string :model_name
      t.text :error_message
      t.datetime :started_at
      t.datetime :completed_at
      t.timestamps
    end
    add_index :ai_runs, %i[target_type target_id created_at], name: "idx_ai_runs_target_created"

    create_table :ai_notes, id: :uuid do |t|
      t.string :target_type, null: false
      t.uuid :target_id, null: false
      t.references :ai_prompt, type: :uuid, foreign_key: true
      t.references :created_by_user, type: :uuid, foreign_key: { to_table: :users }
      t.string :note_type, null: false, default: "summary"
      t.text :content, null: false
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :ai_notes, %i[target_type target_id note_type], name: "idx_ai_notes_target"

    create_table :renewal_requests, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.references :subscription, type: :uuid, foreign_key: true
      t.references :reviewed_by_user, type: :uuid, foreign_key: { to_table: :users }
      t.string :status, null: false, default: "pending"
      t.datetime :requested_at, null: false
      t.datetime :reviewed_at
      t.text :decision_notes
      t.jsonb :proposed_changes, null: false, default: {}
      t.timestamps
    end

    create_table :orders, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.references :form_request, type: :uuid, foreign_key: true
      t.references :follow_up_form, type: :uuid, foreign_key: true
      t.references :renewal_request, type: :uuid, foreign_key: true
      t.references :subscription, type: :uuid, foreign_key: true
      t.references :pharmacy, type: :uuid, foreign_key: true
      t.references :created_by_user, type: :uuid, foreign_key: { to_table: :users }
      t.string :status, null: false, default: "draft"
      t.string :fulfillment_status, null: false, default: "pending"
      t.string :currency, null: false, default: "usd"
      t.integer :subtotal_cents, null: false, default: 0
      t.integer :discount_cents, null: false, default: 0
      t.integer :tax_cents, null: false, default: 0
      t.integer :shipping_cents, null: false, default: 0
      t.integer :total_cents, null: false, default: 0
      t.datetime :placed_at
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :orders, %i[patient_id created_at]
    add_index :orders, %i[status created_at]

    add_reference :renewal_requests, :based_on_order, type: :uuid, foreign_key: { to_table: :orders }

    create_table :order_items, id: :uuid do |t|
      t.references :order, null: false, type: :uuid, foreign_key: true
      t.references :package, type: :uuid, foreign_key: true
      t.references :medication, type: :uuid, foreign_key: true
      t.references :parent_order_item, type: :uuid, foreign_key: { to_table: :order_items }
      t.string :item_type, null: false, default: "medication"
      t.boolean :is_primary, null: false, default: false
      t.string :sku_snapshot
      t.string :title_snapshot, null: false
      t.integer :quantity, null: false, default: 1
      t.integer :unit_price_cents, null: false, default: 0
      t.integer :discount_cents, null: false, default: 0
      t.integer :total_cents, null: false, default: 0
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :order_items, %i[order_id is_primary], unique: true,
              where: "is_primary = true",
              name: "idx_order_items_one_primary"

    create_table :order_dispatches, id: :uuid do |t|
      t.references :order, null: false, type: :uuid, foreign_key: true
      t.references :pharmacy, null: false, type: :uuid, foreign_key: true
      t.string :status, null: false, default: "pending"
      t.string :external_order_id
      t.integer :attempt_count, null: false, default: 0
      t.datetime :dispatched_at
      t.datetime :last_attempt_at
      t.text :last_error
      t.jsonb :request_payload, null: false, default: {}
      t.jsonb :response_payload, null: false, default: {}
      t.timestamps
    end
    add_index :order_dispatches, :external_order_id

    create_table :invoices, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.references :order, type: :uuid, foreign_key: true
      t.references :subscription, type: :uuid, foreign_key: true
      t.string :number, null: false
      t.string :status, null: false, default: "draft"
      t.string :currency, null: false, default: "usd"
      t.integer :amount_due_cents, null: false, default: 0
      t.integer :amount_paid_cents, null: false, default: 0
      t.integer :refunded_cents, null: false, default: 0
      t.datetime :due_at
      t.datetime :paid_at
      t.datetime :canceled_at
      t.string :external_processor_id
      t.jsonb :billing_snapshot, null: false, default: {}
      t.jsonb :processor_payload, null: false, default: {}
      t.timestamps
    end
    add_index :invoices, :number, unique: true
    add_index :invoices, %i[status due_at]
    add_index :invoices, %i[patient_id created_at]

    create_table :refunds, id: :uuid do |t|
      t.references :invoice, null: false, type: :uuid, foreign_key: true
      t.references :initiated_by_user, type: :uuid, foreign_key: { to_table: :users }
      t.integer :amount_cents, null: false
      t.string :reason
      t.string :status, null: false, default: "pending"
      t.string :external_refund_id
      t.jsonb :payload, null: false, default: {}
      t.timestamps
    end
    add_index :refunds, :external_refund_id, unique: true

    create_table :api_logs, id: :uuid do |t|
      t.string :kind, null: false
      t.string :provider
      t.string :endpoint
      t.string :request_id
      t.string :idempotency_key
      t.integer :status_code
      t.integer :latency_ms
      t.jsonb :request_payload, null: false, default: {}
      t.jsonb :response_payload, null: false, default: {}
      t.timestamps
    end
    add_index :api_logs, %i[kind provider created_at]
    add_index :api_logs, :request_id

    create_table :email_logs, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.references :order, type: :uuid, foreign_key: true
      t.references :invoice, type: :uuid, foreign_key: true
      t.string :template_key
      t.string :provider_message_id
      t.string :status, null: false, default: "queued"
      t.datetime :sent_at
      t.jsonb :payload, null: false, default: {}
      t.timestamps
    end
    add_index :email_logs, :provider_message_id

    create_table :sms_logs, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.references :order, type: :uuid, foreign_key: true
      t.references :invoice, type: :uuid, foreign_key: true
      t.string :template_key
      t.string :provider_message_id
      t.string :status, null: false, default: "queued"
      t.datetime :sent_at
      t.jsonb :payload, null: false, default: {}
      t.timestamps
    end
    add_index :sms_logs, :provider_message_id

    create_table :tasks, id: :uuid do |t|
      t.string :title, null: false
      t.text :body
      t.string :status, null: false, default: "created"
      t.string :priority, null: false, default: "normal"
      t.references :created_by_user, null: false, type: :uuid, foreign_key: { to_table: :users }
      t.references :assigned_to_user, type: :uuid, foreign_key: { to_table: :users }
      t.string :taskable_type
      t.uuid :taskable_id
      t.datetime :due_at
      t.boolean :active, null: false, default: true
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end
    add_index :tasks, %i[taskable_type taskable_id]
    add_index :tasks, %i[status due_at]

    create_table :task_comments, id: :uuid do |t|
      t.references :task, null: false, type: :uuid, foreign_key: true
      t.references :user, null: false, type: :uuid, foreign_key: true
      t.text :comment, null: false
      t.timestamps
    end

    create_table :patient_weight_entries, id: :uuid do |t|
      t.references :patient, null: false, type: :uuid, foreign_key: true
      t.date :logged_on, null: false
      t.decimal :weight_lbs, null: false, precision: 6, scale: 2
      t.string :source
      t.text :notes
      t.timestamps
    end
    add_index :patient_weight_entries, %i[patient_id logged_on], unique: true
  end
end
