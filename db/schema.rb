# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_03_17_124500) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "citext"
  enable_extension "pg_catalog.plpgsql"
  enable_extension "pgcrypto"

  create_table "active_storage_attachments", force: :cascade do |t|
    t.bigint "blob_id", null: false
    t.datetime "created_at", null: false
    t.string "name", null: false
    t.bigint "record_id", null: false
    t.string "record_type", null: false
    t.index ["blob_id"], name: "index_active_storage_attachments_on_blob_id"
    t.index ["record_type", "record_id", "name", "blob_id"], name: "index_active_storage_attachments_uniqueness", unique: true
  end

  create_table "active_storage_blobs", force: :cascade do |t|
    t.bigint "byte_size", null: false
    t.string "checksum"
    t.string "content_type"
    t.datetime "created_at", null: false
    t.string "filename", null: false
    t.string "key", null: false
    t.text "metadata"
    t.string "service_name", null: false
    t.index ["key"], name: "index_active_storage_blobs_on_key", unique: true
  end

  create_table "active_storage_variant_records", force: :cascade do |t|
    t.bigint "blob_id", null: false
    t.string "variation_digest", null: false
    t.index ["blob_id", "variation_digest"], name: "index_active_storage_variant_records_uniqueness", unique: true
  end

  create_table "ai_notes", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "ai_prompt_id"
    t.text "content", null: false
    t.datetime "created_at", null: false
    t.uuid "created_by_user_id"
    t.jsonb "metadata", default: {}, null: false
    t.string "note_type", default: "summary", null: false
    t.uuid "target_id", null: false
    t.string "target_type", null: false
    t.datetime "updated_at", null: false
    t.index ["ai_prompt_id"], name: "index_ai_notes_on_ai_prompt_id"
    t.index ["created_by_user_id"], name: "index_ai_notes_on_created_by_user_id"
    t.index ["target_type", "target_id", "note_type"], name: "idx_ai_notes_target"
  end

  create_table "ai_prompt_bindings", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.uuid "ai_prompt_id", null: false
    t.datetime "created_at", null: false
    t.jsonb "form_template_ids", default: [], null: false
    t.string "output_key", null: false
    t.jsonb "output_schema", default: {}, null: false
    t.integer "priority", default: 100, null: false
    t.string "target_type", null: false
    t.datetime "updated_at", null: false
    t.index ["ai_prompt_id"], name: "index_ai_prompt_bindings_on_ai_prompt_id"
    t.index ["target_type", "output_key", "ai_prompt_id"], name: "idx_ai_prompt_bindings_target_key_prompt", unique: true
  end

  create_table "ai_prompts", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.jsonb "metadata", default: {}, null: false
    t.string "name", null: false
    t.text "prompt_template", null: false
    t.string "target_type", null: false
    t.datetime "updated_at", null: false
    t.integer "version", default: 1, null: false
    t.index ["target_type", "name", "version"], name: "idx_ai_prompts_unique_version", unique: true
  end

  create_table "ai_runs", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "ai_prompt_id", null: false
    t.datetime "completed_at"
    t.integer "completion_tokens"
    t.datetime "created_at", null: false
    t.text "error_message"
    t.jsonb "input_snapshot", default: {}, null: false
    t.string "llm_model"
    t.jsonb "output_payload", default: {}, null: false
    t.integer "prompt_tokens"
    t.datetime "started_at"
    t.string "status", default: "pending", null: false
    t.uuid "target_id", null: false
    t.string "target_type", null: false
    t.integer "total_tokens"
    t.datetime "updated_at", null: false
    t.index ["ai_prompt_id"], name: "index_ai_runs_on_ai_prompt_id"
    t.index ["target_type", "target_id", "created_at"], name: "idx_ai_runs_target_created"
  end

  create_table "api_logs", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.string "endpoint"
    t.string "idempotency_key"
    t.string "kind", null: false
    t.integer "latency_ms"
    t.string "provider"
    t.string "request_id"
    t.jsonb "request_payload", default: {}, null: false
    t.jsonb "response_payload", default: {}, null: false
    t.integer "status_code"
    t.datetime "updated_at", null: false
    t.index ["kind", "provider", "created_at"], name: "index_api_logs_on_kind_and_provider_and_created_at"
    t.index ["request_id"], name: "index_api_logs_on_request_id"
  end

  create_table "audit_events", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.string "action", null: false
    t.uuid "actor_user_id"
    t.datetime "created_at", null: false
    t.string "ip_address"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "occurred_at", null: false
    t.string "request_id"
    t.string "resource_id"
    t.string "resource_type", null: false
    t.datetime "updated_at", null: false
    t.index ["action", "occurred_at"], name: "index_audit_events_on_action_and_occurred_at"
    t.index ["actor_user_id"], name: "index_audit_events_on_actor_user_id"
    t.index ["occurred_at"], name: "index_audit_events_on_occurred_at"
    t.index ["resource_type", "resource_id", "occurred_at"], name: "idx_audit_events_resource_timeline"
  end

  create_table "discounts", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.integer "amount_cents"
    t.string "code", null: false
    t.datetime "created_at", null: false
    t.datetime "ends_at"
    t.string "kind", null: false
    t.decimal "percent_value", precision: 6, scale: 3
    t.jsonb "rules", default: {}, null: false
    t.datetime "starts_at"
    t.datetime "updated_at", null: false
    t.index ["code"], name: "index_discounts_on_code", unique: true
  end

  create_table "email_logs", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.uuid "invoice_id"
    t.uuid "order_id"
    t.uuid "patient_id", null: false
    t.jsonb "payload", default: {}, null: false
    t.string "provider_message_id"
    t.datetime "sent_at"
    t.string "status", default: "queued", null: false
    t.string "template_key"
    t.datetime "updated_at", null: false
    t.index ["invoice_id"], name: "index_email_logs_on_invoice_id"
    t.index ["order_id"], name: "index_email_logs_on_order_id"
    t.index ["patient_id"], name: "index_email_logs_on_patient_id"
    t.index ["provider_message_id"], name: "index_email_logs_on_provider_message_id"
  end

  create_table "follow_up_forms", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.text "clinical_notes"
    t.datetime "created_at", null: false
    t.jsonb "derived_data", default: {}, null: false
    t.boolean "flagged", default: false, null: false
    t.jsonb "form_data", default: {}, null: false
    t.uuid "form_request_id"
    t.text "message_to_patient"
    t.uuid "patient_id", null: false
    t.datetime "reviewed_at"
    t.uuid "reviewed_by_user_id"
    t.string "status", default: "pending", null: false
    t.datetime "submitted_at"
    t.uuid "subscription_id"
    t.datetime "updated_at", null: false
    t.index ["form_request_id"], name: "index_follow_up_forms_on_form_request_id"
    t.index ["patient_id", "status"], name: "index_follow_up_forms_on_patient_id_and_status"
    t.index ["patient_id"], name: "index_follow_up_forms_on_patient_id"
    t.index ["reviewed_by_user_id"], name: "index_follow_up_forms_on_reviewed_by_user_id"
    t.index ["subscription_id"], name: "index_follow_up_forms_on_subscription_id"
  end

  create_table "form_requests", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.text "clinical_notes"
    t.text "contraindications"
    t.datetime "created_at", null: false
    t.jsonb "derived_data", default: {}, null: false
    t.integer "duration_months", default: 1, null: false
    t.boolean "flagged", default: false, null: false
    t.jsonb "form_data", default: {}, null: false
    t.text "message_to_patient"
    t.uuid "package_id"
    t.uuid "patient_id", null: false
    t.uuid "pharmacy_id"
    t.string "request_type", default: "initial", null: false
    t.datetime "reviewed_at"
    t.uuid "reviewed_by_user_id"
    t.uuid "selected_medication_id"
    t.string "status", default: "pending", null: false
    t.datetime "submitted_at"
    t.uuid "subscription_id"
    t.datetime "updated_at", null: false
    t.index ["package_id"], name: "index_form_requests_on_package_id"
    t.index ["patient_id", "status"], name: "index_form_requests_on_patient_id_and_status"
    t.index ["patient_id"], name: "index_form_requests_on_patient_id"
    t.index ["pharmacy_id"], name: "index_form_requests_on_pharmacy_id"
    t.index ["reviewed_by_user_id"], name: "index_form_requests_on_reviewed_by_user_id"
    t.index ["selected_medication_id"], name: "index_form_requests_on_selected_medication_id"
    t.index ["subscription_id"], name: "index_form_requests_on_subscription_id"
  end

  create_table "intake_form_sessions", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.string "access_token", null: false
    t.jsonb "answers", default: {}, null: false
    t.jsonb "calculations", default: {}, null: false
    t.datetime "completed_at"
    t.datetime "created_at", null: false
    t.string "current_screen_id"
    t.datetime "expires_at"
    t.jsonb "flags", default: [], null: false
    t.jsonb "gate_state", default: {}, null: false
    t.uuid "intake_form_template_id", null: false
    t.integer "intake_form_version", default: 1, null: false
    t.datetime "last_activity_at"
    t.string "last_screen_id"
    t.jsonb "metadata", default: {}, null: false
    t.uuid "patient_id"
    t.string "status", default: "in_progress", null: false
    t.datetime "submitted_at"
    t.datetime "updated_at", null: false
    t.jsonb "warnings", default: [], null: false
    t.index ["access_token"], name: "index_intake_form_sessions_on_access_token", unique: true
    t.index ["intake_form_template_id", "status"], name: "idx_intake_form_sessions_template_status"
    t.index ["intake_form_template_id"], name: "index_intake_form_sessions_on_intake_form_template_id"
    t.index ["patient_id", "created_at"], name: "idx_intake_form_sessions_patient_created"
    t.index ["patient_id"], name: "index_intake_form_sessions_on_patient_id"
  end

  create_table "intake_form_templates", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.uuid "created_by_user_id"
    t.text "description"
    t.jsonb "metadata", default: {}, null: false
    t.string "name", null: false
    t.datetime "published_at"
    t.jsonb "schema", default: {}, null: false
    t.uuid "service_type_id", null: false
    t.jsonb "settings", default: {}, null: false
    t.string "slug", null: false
    t.string "status", default: "draft", null: false
    t.datetime "updated_at", null: false
    t.uuid "updated_by_user_id"
    t.integer "version", default: 1, null: false
    t.index ["service_type_id"], name: "index_intake_form_templates_on_service_type_id"
    t.index ["slug"], name: "index_intake_form_templates_on_slug", unique: true
    t.index ["status", "updated_at"], name: "index_intake_form_templates_on_status_and_updated_at"
    t.index ["status"], name: "index_intake_form_templates_on_status"
  end

  create_table "invoices", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.integer "amount_due_cents", default: 0, null: false
    t.integer "amount_paid_cents", default: 0, null: false
    t.jsonb "billing_snapshot", default: {}, null: false
    t.datetime "canceled_at"
    t.datetime "created_at", null: false
    t.string "currency", default: "usd", null: false
    t.datetime "due_at"
    t.string "external_processor_id"
    t.uuid "form_request_id"
    t.datetime "fulfilled_at"
    t.string "number", null: false
    t.uuid "order_id"
    t.datetime "paid_at"
    t.uuid "patient_id", null: false
    t.jsonb "processor_payload", default: {}, null: false
    t.integer "refunded_cents", default: 0, null: false
    t.string "status", default: "draft", null: false
    t.uuid "subscription_id"
    t.datetime "updated_at", null: false
    t.index ["form_request_id"], name: "index_invoices_on_form_request_id"
    t.index ["fulfilled_at"], name: "index_invoices_on_fulfilled_at"
    t.index ["number"], name: "index_invoices_on_number", unique: true
    t.index ["order_id"], name: "index_invoices_on_order_id"
    t.index ["patient_id", "created_at"], name: "index_invoices_on_patient_id_and_created_at"
    t.index ["patient_id"], name: "index_invoices_on_patient_id"
    t.index ["status", "due_at"], name: "index_invoices_on_status_and_due_at"
    t.index ["subscription_id"], name: "index_invoices_on_subscription_id"
  end

  create_table "medication_state_availabilities", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "available", default: true, null: false
    t.datetime "created_at", null: false
    t.uuid "medication_id", null: false
    t.string "reason_code"
    t.jsonb "rules", default: {}, null: false
    t.string "state_code", null: false
    t.datetime "updated_at", null: false
    t.index ["medication_id", "state_code"], name: "idx_medication_state_availability_unique", unique: true
    t.index ["medication_id"], name: "index_medication_state_availabilities_on_medication_id"
  end

  create_table "medications", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.string "form"
    t.jsonb "metadata", default: {}, null: false
    t.string "name", null: false
    t.string "slug", null: false
    t.string "strength"
    t.datetime "updated_at", null: false
    t.index ["slug"], name: "index_medications_on_slug", unique: true
  end

  create_table "order_dispatches", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.integer "attempt_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "dispatched_at"
    t.string "external_order_id"
    t.string "idempotency_key"
    t.datetime "last_attempt_at"
    t.text "last_error"
    t.uuid "order_id", null: false
    t.uuid "pharmacy_id", null: false
    t.jsonb "request_payload", default: {}, null: false
    t.jsonb "response_payload", default: {}, null: false
    t.string "status", default: "pending", null: false
    t.datetime "updated_at", null: false
    t.index ["external_order_id"], name: "index_order_dispatches_on_external_order_id"
    t.index ["idempotency_key"], name: "index_order_dispatches_on_idempotency_key", unique: true
    t.index ["order_id"], name: "index_order_dispatches_on_order_id"
    t.index ["pharmacy_id"], name: "index_order_dispatches_on_pharmacy_id"
  end

  create_table "order_items", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.integer "discount_cents", default: 0, null: false
    t.boolean "is_primary", default: false, null: false
    t.string "item_type", default: "medication", null: false
    t.uuid "medication_id"
    t.jsonb "metadata", default: {}, null: false
    t.uuid "order_id", null: false
    t.uuid "package_id"
    t.uuid "parent_order_item_id"
    t.integer "quantity", default: 1, null: false
    t.string "sku_snapshot"
    t.string "title_snapshot", null: false
    t.integer "total_cents", default: 0, null: false
    t.integer "unit_price_cents", default: 0, null: false
    t.datetime "updated_at", null: false
    t.index ["medication_id"], name: "index_order_items_on_medication_id"
    t.index ["order_id", "is_primary"], name: "idx_order_items_one_primary", unique: true, where: "(is_primary = true)"
    t.index ["order_id"], name: "index_order_items_on_order_id"
    t.index ["package_id"], name: "index_order_items_on_package_id"
    t.index ["parent_order_item_id"], name: "index_order_items_on_parent_order_item_id"
  end

  create_table "orders", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.uuid "created_by_user_id"
    t.string "currency", default: "usd", null: false
    t.integer "discount_cents", default: 0, null: false
    t.uuid "follow_up_form_id"
    t.uuid "form_request_id"
    t.string "fulfillment_status", default: "pending", null: false
    t.jsonb "metadata", default: {}, null: false
    t.uuid "patient_id", null: false
    t.uuid "pharmacy_id"
    t.datetime "placed_at"
    t.uuid "renewal_request_id"
    t.integer "shipping_cents", default: 0, null: false
    t.string "status", default: "draft", null: false
    t.uuid "subscription_id"
    t.integer "subtotal_cents", default: 0, null: false
    t.integer "tax_cents", default: 0, null: false
    t.integer "total_cents", default: 0, null: false
    t.datetime "updated_at", null: false
    t.index ["created_by_user_id"], name: "index_orders_on_created_by_user_id"
    t.index ["follow_up_form_id"], name: "index_orders_on_follow_up_form_id"
    t.index ["form_request_id"], name: "index_orders_on_form_request_id"
    t.index ["patient_id", "created_at"], name: "index_orders_on_patient_id_and_created_at"
    t.index ["patient_id"], name: "index_orders_on_patient_id"
    t.index ["pharmacy_id"], name: "index_orders_on_pharmacy_id"
    t.index ["renewal_request_id"], name: "index_orders_on_renewal_request_id"
    t.index ["status", "created_at"], name: "index_orders_on_status_and_created_at"
    t.index ["subscription_id"], name: "index_orders_on_subscription_id"
  end

  create_table "package_discounts", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "auto_applied", default: false, null: false
    t.datetime "created_at", null: false
    t.uuid "discount_id", null: false
    t.uuid "package_id", null: false
    t.integer "priority", default: 100, null: false
    t.datetime "updated_at", null: false
    t.index ["discount_id"], name: "index_package_discounts_on_discount_id"
    t.index ["package_id", "discount_id"], name: "index_package_discounts_on_package_id_and_discount_id", unique: true
    t.index ["package_id"], name: "index_package_discounts_on_package_id"
  end

  create_table "package_items", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.boolean "is_primary", default: false, null: false
    t.string "item_type", default: "medication", null: false
    t.uuid "medication_id"
    t.jsonb "metadata", default: {}, null: false
    t.uuid "package_id", null: false
    t.integer "position", default: 0, null: false
    t.integer "quantity", default: 1, null: false
    t.string "sku"
    t.string "title", null: false
    t.string "unit"
    t.integer "unit_price_cents", default: 0, null: false
    t.datetime "updated_at", null: false
    t.index ["medication_id"], name: "index_package_items_on_medication_id"
    t.index ["package_id", "is_primary"], name: "idx_package_items_one_primary", unique: true, where: "(is_primary = true)"
    t.index ["package_id"], name: "index_package_items_on_package_id"
    t.index ["sku"], name: "index_package_items_on_sku"
  end

  create_table "packages", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.integer "base_price_cents", default: 0, null: false
    t.datetime "created_at", null: false
    t.jsonb "metadata", default: {}, null: false
    t.string "name", null: false
    t.uuid "pharmacy_id"
    t.string "service_type", default: "weight_loss", null: false
    t.boolean "starter_package", default: false, null: false
    t.datetime "updated_at", null: false
    t.index ["active"], name: "index_packages_on_active"
    t.index ["pharmacy_id"], name: "index_packages_on_pharmacy_id"
  end

  create_table "patient_addresses", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.string "address_type", default: "shipping", null: false
    t.string "city", null: false
    t.string "country_code", default: "US", null: false
    t.datetime "created_at", null: false
    t.boolean "is_primary", default: false, null: false
    t.string "line1", null: false
    t.string "line2"
    t.jsonb "metadata", default: {}, null: false
    t.uuid "patient_id", null: false
    t.string "postal_code", null: false
    t.string "state_code", null: false
    t.datetime "updated_at", null: false
    t.index ["patient_id"], name: "idx_patient_addresses_one_primary", unique: true, where: "((is_primary = true) AND (active = true))"
    t.index ["patient_id"], name: "index_patient_addresses_on_patient_id"
  end

  create_table "patient_tags", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.uuid "patient_id", null: false
    t.uuid "tag_id", null: false
    t.datetime "updated_at", null: false
    t.index ["patient_id", "tag_id"], name: "index_patient_tags_on_patient_id_and_tag_id", unique: true
    t.index ["patient_id"], name: "index_patient_tags_on_patient_id"
    t.index ["tag_id"], name: "index_patient_tags_on_tag_id"
  end

  create_table "patient_weight_entries", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.date "logged_on", null: false
    t.text "notes"
    t.uuid "patient_id", null: false
    t.string "source"
    t.datetime "updated_at", null: false
    t.decimal "weight_lbs", precision: 6, scale: 2, null: false
    t.index ["patient_id", "logged_on"], name: "index_patient_weight_entries_on_patient_id_and_logged_on", unique: true
    t.index ["patient_id"], name: "index_patient_weight_entries_on_patient_id"
  end

  create_table "patients", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.date "date_of_birth"
    t.citext "email", null: false
    t.string "external_patient_id"
    t.string "password_digest"
    t.string "phone"
    t.jsonb "preferences", default: {}, null: false
    t.jsonb "profile_data", default: {}, null: false
    t.string "sex_at_birth"
    t.string "status", default: "active", null: false
    t.string "stripe_customer_id"
    t.string "stripe_default_payment_method_id"
    t.datetime "updated_at", null: false
    t.index ["email"], name: "index_patients_on_email"
    t.index ["email"], name: "index_patients_on_email_unique", unique: true
    t.index ["external_patient_id"], name: "index_patients_on_external_patient_id", unique: true
    t.index ["status"], name: "index_patients_on_status"
    t.index ["stripe_customer_id"], name: "index_patients_on_stripe_customer_id", unique: true
    t.index ["stripe_default_payment_method_id"], name: "index_patients_on_stripe_default_payment_method_id"
  end

  create_table "pharmacies", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.string "api_base_url"
    t.datetime "created_at", null: false
    t.string "fulfillment_mode", default: "api", null: false
    t.jsonb "metadata", default: {}, null: false
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_pharmacies_on_name", unique: true
  end

  create_table "pharmacy_medications", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.uuid "medication_id", null: false
    t.uuid "pharmacy_id", null: false
    t.jsonb "rules", default: {}, null: false
    t.datetime "updated_at", null: false
    t.index ["medication_id"], name: "index_pharmacy_medications_on_medication_id"
    t.index ["pharmacy_id", "medication_id"], name: "index_pharmacy_medications_on_pharmacy_id_and_medication_id", unique: true
    t.index ["pharmacy_id"], name: "index_pharmacy_medications_on_pharmacy_id"
  end

  create_table "pharmacy_state_availabilities", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "available", default: true, null: false
    t.datetime "created_at", null: false
    t.uuid "pharmacy_id", null: false
    t.string "reason_code"
    t.jsonb "rules", default: {}, null: false
    t.string "state_code", null: false
    t.datetime "updated_at", null: false
    t.index ["pharmacy_id", "state_code"], name: "idx_pharmacy_state_availability_unique", unique: true
    t.index ["pharmacy_id"], name: "index_pharmacy_state_availabilities_on_pharmacy_id"
  end

  create_table "pricing_rules", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.jsonb "actions", default: {}, null: false
    t.boolean "active", default: true, null: false
    t.jsonb "conditions", default: {}, null: false
    t.datetime "created_at", null: false
    t.string "name", null: false
    t.integer "priority", default: 100, null: false
    t.datetime "updated_at", null: false
  end

  create_table "refunds", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.integer "amount_cents", null: false
    t.datetime "created_at", null: false
    t.string "external_refund_id"
    t.uuid "initiated_by_user_id"
    t.uuid "invoice_id", null: false
    t.jsonb "payload", default: {}, null: false
    t.string "reason"
    t.string "status", default: "pending", null: false
    t.datetime "updated_at", null: false
    t.index ["external_refund_id"], name: "index_refunds_on_external_refund_id", unique: true
    t.index ["initiated_by_user_id"], name: "index_refunds_on_initiated_by_user_id"
    t.index ["invoice_id"], name: "index_refunds_on_invoice_id"
  end

  create_table "renewal_requests", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "based_on_order_id"
    t.datetime "created_at", null: false
    t.text "decision_notes"
    t.uuid "patient_id", null: false
    t.jsonb "proposed_changes", default: {}, null: false
    t.datetime "requested_at", null: false
    t.datetime "reviewed_at"
    t.uuid "reviewed_by_user_id"
    t.string "status", default: "pending", null: false
    t.uuid "subscription_id"
    t.datetime "updated_at", null: false
    t.index ["based_on_order_id"], name: "index_renewal_requests_on_based_on_order_id"
    t.index ["patient_id"], name: "index_renewal_requests_on_patient_id"
    t.index ["reviewed_by_user_id"], name: "index_renewal_requests_on_reviewed_by_user_id"
    t.index ["subscription_id"], name: "index_renewal_requests_on_subscription_id"
  end

  create_table "roles", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.string "description"
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_roles_on_name", unique: true
  end

  create_table "service_types", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.text "description"
    t.string "name", null: false
    t.integer "position", default: 100, null: false
    t.string "slug", null: false
    t.datetime "updated_at", null: false
    t.index ["active", "position"], name: "idx_service_types_active_position"
    t.index ["slug"], name: "index_service_types_on_slug", unique: true
  end

  create_table "sms_logs", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.uuid "invoice_id"
    t.uuid "order_id"
    t.uuid "patient_id", null: false
    t.jsonb "payload", default: {}, null: false
    t.string "provider_message_id"
    t.datetime "sent_at"
    t.string "status", default: "queued", null: false
    t.string "template_key"
    t.datetime "updated_at", null: false
    t.index ["invoice_id"], name: "index_sms_logs_on_invoice_id"
    t.index ["order_id"], name: "index_sms_logs_on_order_id"
    t.index ["patient_id"], name: "index_sms_logs_on_patient_id"
    t.index ["provider_message_id"], name: "index_sms_logs_on_provider_message_id"
  end

  create_table "solid_queue_blocked_executions", force: :cascade do |t|
    t.string "concurrency_key", null: false
    t.datetime "created_at", null: false
    t.datetime "expires_at", null: false
    t.bigint "job_id", null: false
    t.integer "priority", default: 0, null: false
    t.string "queue_name", null: false
    t.index ["concurrency_key", "priority", "job_id"], name: "index_solid_queue_blocked_executions_for_release"
    t.index ["expires_at", "concurrency_key"], name: "index_solid_queue_blocked_executions_for_maintenance"
    t.index ["job_id"], name: "index_solid_queue_blocked_executions_on_job_id", unique: true
  end

  create_table "solid_queue_claimed_executions", force: :cascade do |t|
    t.datetime "created_at", null: false
    t.bigint "job_id", null: false
    t.bigint "process_id"
    t.index ["job_id"], name: "index_solid_queue_claimed_executions_on_job_id", unique: true
    t.index ["process_id", "job_id"], name: "index_solid_queue_claimed_executions_on_process_id_and_job_id"
  end

  create_table "solid_queue_failed_executions", force: :cascade do |t|
    t.datetime "created_at", null: false
    t.text "error"
    t.bigint "job_id", null: false
    t.index ["job_id"], name: "index_solid_queue_failed_executions_on_job_id", unique: true
  end

  create_table "solid_queue_jobs", force: :cascade do |t|
    t.string "active_job_id"
    t.text "arguments"
    t.string "class_name", null: false
    t.string "concurrency_key"
    t.datetime "created_at", null: false
    t.datetime "finished_at"
    t.integer "priority", default: 0, null: false
    t.string "queue_name", null: false
    t.datetime "scheduled_at"
    t.datetime "updated_at", null: false
    t.index ["active_job_id"], name: "index_solid_queue_jobs_on_active_job_id"
    t.index ["class_name"], name: "index_solid_queue_jobs_on_class_name"
    t.index ["finished_at"], name: "index_solid_queue_jobs_on_finished_at"
    t.index ["queue_name", "finished_at"], name: "index_solid_queue_jobs_for_filtering"
    t.index ["scheduled_at", "finished_at"], name: "index_solid_queue_jobs_for_alerting"
  end

  create_table "solid_queue_pauses", force: :cascade do |t|
    t.datetime "created_at", null: false
    t.string "queue_name", null: false
    t.index ["queue_name"], name: "index_solid_queue_pauses_on_queue_name", unique: true
  end

  create_table "solid_queue_processes", force: :cascade do |t|
    t.datetime "created_at", null: false
    t.string "hostname"
    t.string "kind", null: false
    t.datetime "last_heartbeat_at", null: false
    t.text "metadata"
    t.string "name", null: false
    t.integer "pid", null: false
    t.bigint "supervisor_id"
    t.index ["last_heartbeat_at"], name: "index_solid_queue_processes_on_last_heartbeat_at"
    t.index ["name", "supervisor_id"], name: "index_solid_queue_processes_on_name_and_supervisor_id", unique: true
    t.index ["supervisor_id"], name: "index_solid_queue_processes_on_supervisor_id"
  end

  create_table "solid_queue_ready_executions", force: :cascade do |t|
    t.datetime "created_at", null: false
    t.bigint "job_id", null: false
    t.integer "priority", default: 0, null: false
    t.string "queue_name", null: false
    t.index ["job_id"], name: "index_solid_queue_ready_executions_on_job_id", unique: true
    t.index ["priority", "job_id"], name: "index_solid_queue_poll_all"
    t.index ["queue_name", "priority", "job_id"], name: "index_solid_queue_poll_by_queue"
  end

  create_table "solid_queue_recurring_executions", force: :cascade do |t|
    t.datetime "created_at", null: false
    t.bigint "job_id", null: false
    t.datetime "run_at", null: false
    t.string "task_key", null: false
    t.index ["job_id"], name: "index_solid_queue_recurring_executions_on_job_id", unique: true
    t.index ["task_key", "run_at"], name: "index_solid_queue_recurring_executions_on_task_key_and_run_at", unique: true
  end

  create_table "solid_queue_recurring_tasks", force: :cascade do |t|
    t.text "arguments"
    t.string "class_name"
    t.string "command", limit: 2048
    t.datetime "created_at", null: false
    t.text "description"
    t.string "key", null: false
    t.integer "priority", default: 0
    t.string "queue_name"
    t.string "schedule", null: false
    t.boolean "static", default: true, null: false
    t.datetime "updated_at", null: false
    t.index ["key"], name: "index_solid_queue_recurring_tasks_on_key", unique: true
    t.index ["static"], name: "index_solid_queue_recurring_tasks_on_static"
  end

  create_table "solid_queue_scheduled_executions", force: :cascade do |t|
    t.datetime "created_at", null: false
    t.bigint "job_id", null: false
    t.integer "priority", default: 0, null: false
    t.string "queue_name", null: false
    t.datetime "scheduled_at", null: false
    t.index ["job_id"], name: "index_solid_queue_scheduled_executions_on_job_id", unique: true
    t.index ["scheduled_at", "priority", "job_id"], name: "index_solid_queue_dispatch_all"
  end

  create_table "solid_queue_semaphores", force: :cascade do |t|
    t.datetime "created_at", null: false
    t.datetime "expires_at", null: false
    t.string "key", null: false
    t.datetime "updated_at", null: false
    t.integer "value", default: 1, null: false
    t.index ["expires_at"], name: "index_solid_queue_semaphores_on_expires_at"
    t.index ["key", "value"], name: "index_solid_queue_semaphores_on_key_and_value"
    t.index ["key"], name: "index_solid_queue_semaphores_on_key", unique: true
  end

  create_table "states", primary_key: "code", id: :string, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.string "name", null: false
    t.datetime "updated_at", null: false
  end

  create_table "subscription_items", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.integer "interval_count", default: 1, null: false
    t.string "interval_unit", default: "month", null: false
    t.boolean "is_primary", default: false, null: false
    t.string "item_type", default: "package", null: false
    t.uuid "medication_id"
    t.jsonb "metadata", default: {}, null: false
    t.uuid "package_id"
    t.integer "quantity", default: 1, null: false
    t.uuid "subscription_id", null: false
    t.integer "unit_price_cents", default: 0, null: false
    t.datetime "updated_at", null: false
    t.index ["medication_id"], name: "index_subscription_items_on_medication_id"
    t.index ["package_id"], name: "index_subscription_items_on_package_id"
    t.index ["subscription_id", "is_primary"], name: "idx_subscription_items_one_primary", unique: true, where: "(is_primary = true)"
    t.index ["subscription_id"], name: "index_subscription_items_on_subscription_id"
  end

  create_table "subscriptions", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "cancel_at"
    t.datetime "canceled_at"
    t.string "cancellation_reason"
    t.datetime "created_at", null: false
    t.uuid "created_by_user_id"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "next_billing_at"
    t.uuid "package_id"
    t.uuid "patient_id", null: false
    t.datetime "start_at", null: false
    t.string "status", default: "active", null: false
    t.datetime "updated_at", null: false
    t.index ["created_by_user_id"], name: "index_subscriptions_on_created_by_user_id"
    t.index ["next_billing_at"], name: "index_subscriptions_on_next_billing_at"
    t.index ["package_id"], name: "index_subscriptions_on_package_id"
    t.index ["patient_id", "status"], name: "index_subscriptions_on_patient_id_and_status"
    t.index ["patient_id"], name: "index_subscriptions_on_patient_id"
  end

  create_table "tags", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.string "category"
    t.datetime "created_at", null: false
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_tags_on_name", unique: true
  end

  create_table "task_comments", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.text "comment", null: false
    t.datetime "created_at", null: false
    t.uuid "task_id", null: false
    t.datetime "updated_at", null: false
    t.uuid "user_id", null: false
    t.index ["task_id"], name: "index_task_comments_on_task_id"
    t.index ["user_id"], name: "index_task_comments_on_user_id"
  end

  create_table "tasks", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.uuid "assigned_to_user_id"
    t.text "body"
    t.datetime "created_at", null: false
    t.uuid "created_by_user_id", null: false
    t.datetime "due_at"
    t.jsonb "metadata", default: {}, null: false
    t.string "priority", default: "normal", null: false
    t.string "status", default: "created", null: false
    t.uuid "taskable_id"
    t.string "taskable_type"
    t.string "title", null: false
    t.datetime "updated_at", null: false
    t.index ["assigned_to_user_id"], name: "index_tasks_on_assigned_to_user_id"
    t.index ["created_by_user_id"], name: "index_tasks_on_created_by_user_id"
    t.index ["status", "due_at"], name: "index_tasks_on_status_and_due_at"
    t.index ["taskable_type", "taskable_id"], name: "index_tasks_on_taskable_type_and_taskable_id"
  end

  create_table "user_roles", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.datetime "created_at", null: false
    t.uuid "role_id", null: false
    t.datetime "updated_at", null: false
    t.uuid "user_id", null: false
    t.index ["role_id"], name: "index_user_roles_on_role_id"
    t.index ["user_id", "role_id"], name: "index_user_roles_on_user_id_and_role_id", unique: true
    t.index ["user_id"], name: "index_user_roles_on_user_id"
  end

  create_table "users", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.citext "email", null: false
    t.string "first_name", null: false
    t.datetime "last_login_at"
    t.string "last_name", null: false
    t.string "password_digest", null: false
    t.string "phone"
    t.datetime "updated_at", null: false
    t.index ["email"], name: "index_users_on_email", unique: true
  end

  add_foreign_key "active_storage_attachments", "active_storage_blobs", column: "blob_id"
  add_foreign_key "active_storage_variant_records", "active_storage_blobs", column: "blob_id"
  add_foreign_key "ai_notes", "ai_prompts"
  add_foreign_key "ai_notes", "users", column: "created_by_user_id"
  add_foreign_key "ai_prompt_bindings", "ai_prompts"
  add_foreign_key "ai_runs", "ai_prompts"
  add_foreign_key "audit_events", "users", column: "actor_user_id"
  add_foreign_key "email_logs", "invoices"
  add_foreign_key "email_logs", "orders"
  add_foreign_key "email_logs", "patients"
  add_foreign_key "follow_up_forms", "form_requests"
  add_foreign_key "follow_up_forms", "patients"
  add_foreign_key "follow_up_forms", "subscriptions"
  add_foreign_key "follow_up_forms", "users", column: "reviewed_by_user_id"
  add_foreign_key "form_requests", "medications", column: "selected_medication_id"
  add_foreign_key "form_requests", "packages"
  add_foreign_key "form_requests", "patients"
  add_foreign_key "form_requests", "pharmacies"
  add_foreign_key "form_requests", "subscriptions"
  add_foreign_key "form_requests", "users", column: "reviewed_by_user_id"
  add_foreign_key "intake_form_sessions", "intake_form_templates"
  add_foreign_key "intake_form_sessions", "patients"
  add_foreign_key "intake_form_templates", "service_types"
  add_foreign_key "intake_form_templates", "users", column: "created_by_user_id"
  add_foreign_key "intake_form_templates", "users", column: "updated_by_user_id"
  add_foreign_key "invoices", "form_requests"
  add_foreign_key "invoices", "orders"
  add_foreign_key "invoices", "patients"
  add_foreign_key "invoices", "subscriptions"
  add_foreign_key "medication_state_availabilities", "medications"
  add_foreign_key "medication_state_availabilities", "states", column: "state_code", primary_key: "code"
  add_foreign_key "order_dispatches", "orders"
  add_foreign_key "order_dispatches", "pharmacies"
  add_foreign_key "order_items", "medications"
  add_foreign_key "order_items", "order_items", column: "parent_order_item_id"
  add_foreign_key "order_items", "orders"
  add_foreign_key "order_items", "packages"
  add_foreign_key "orders", "follow_up_forms"
  add_foreign_key "orders", "form_requests"
  add_foreign_key "orders", "patients"
  add_foreign_key "orders", "pharmacies"
  add_foreign_key "orders", "renewal_requests"
  add_foreign_key "orders", "subscriptions"
  add_foreign_key "orders", "users", column: "created_by_user_id"
  add_foreign_key "package_discounts", "discounts"
  add_foreign_key "package_discounts", "packages"
  add_foreign_key "package_items", "medications"
  add_foreign_key "package_items", "packages"
  add_foreign_key "packages", "pharmacies"
  add_foreign_key "patient_addresses", "patients"
  add_foreign_key "patient_tags", "patients"
  add_foreign_key "patient_tags", "tags"
  add_foreign_key "patient_weight_entries", "patients"
  add_foreign_key "pharmacy_medications", "medications"
  add_foreign_key "pharmacy_medications", "pharmacies"
  add_foreign_key "pharmacy_state_availabilities", "pharmacies"
  add_foreign_key "pharmacy_state_availabilities", "states", column: "state_code", primary_key: "code"
  add_foreign_key "refunds", "invoices"
  add_foreign_key "refunds", "users", column: "initiated_by_user_id"
  add_foreign_key "renewal_requests", "orders", column: "based_on_order_id"
  add_foreign_key "renewal_requests", "patients"
  add_foreign_key "renewal_requests", "subscriptions"
  add_foreign_key "renewal_requests", "users", column: "reviewed_by_user_id"
  add_foreign_key "sms_logs", "invoices"
  add_foreign_key "sms_logs", "orders"
  add_foreign_key "sms_logs", "patients"
  add_foreign_key "solid_queue_blocked_executions", "solid_queue_jobs", column: "job_id", on_delete: :cascade
  add_foreign_key "solid_queue_claimed_executions", "solid_queue_jobs", column: "job_id", on_delete: :cascade
  add_foreign_key "solid_queue_failed_executions", "solid_queue_jobs", column: "job_id", on_delete: :cascade
  add_foreign_key "solid_queue_ready_executions", "solid_queue_jobs", column: "job_id", on_delete: :cascade
  add_foreign_key "solid_queue_recurring_executions", "solid_queue_jobs", column: "job_id", on_delete: :cascade
  add_foreign_key "solid_queue_scheduled_executions", "solid_queue_jobs", column: "job_id", on_delete: :cascade
  add_foreign_key "subscription_items", "medications"
  add_foreign_key "subscription_items", "packages"
  add_foreign_key "subscription_items", "subscriptions"
  add_foreign_key "subscriptions", "packages"
  add_foreign_key "subscriptions", "patients"
  add_foreign_key "subscriptions", "users", column: "created_by_user_id"
  add_foreign_key "task_comments", "tasks"
  add_foreign_key "task_comments", "users"
  add_foreign_key "tasks", "users", column: "assigned_to_user_id"
  add_foreign_key "tasks", "users", column: "created_by_user_id"
  add_foreign_key "user_roles", "roles"
  add_foreign_key "user_roles", "users"
end
