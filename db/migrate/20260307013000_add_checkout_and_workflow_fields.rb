class AddCheckoutAndWorkflowFields < ActiveRecord::Migration[8.1]
  def change
    unless column_exists?(:patients, :stripe_customer_id)
      add_column :patients, :stripe_customer_id, :string
      add_index :patients, :stripe_customer_id, unique: true
    end

    unless column_exists?(:patients, :stripe_default_payment_method_id)
      add_column :patients, :stripe_default_payment_method_id, :string
      add_index :patients, :stripe_default_payment_method_id
    end

    unless column_exists?(:form_requests, :duration_months)
      add_column :form_requests, :duration_months, :integer, null: false, default: 1
    end

    unless column_exists?(:form_requests, :selected_medication_id)
      add_reference :form_requests, :selected_medication, type: :uuid, foreign_key: { to_table: :medications }
    end

    unless column_exists?(:invoices, :form_request_id)
      add_reference :invoices, :form_request, type: :uuid, foreign_key: true
    end

    unless column_exists?(:invoices, :fulfilled_at)
      add_column :invoices, :fulfilled_at, :datetime
      add_index :invoices, :fulfilled_at
    end
  end
end
