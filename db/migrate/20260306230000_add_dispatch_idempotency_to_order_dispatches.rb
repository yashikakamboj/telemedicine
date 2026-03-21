class AddDispatchIdempotencyToOrderDispatches < ActiveRecord::Migration[8.1]
  def change
    add_column :order_dispatches, :idempotency_key, :string unless column_exists?(:order_dispatches, :idempotency_key)
    add_index :order_dispatches, :idempotency_key, unique: true, if_not_exists: true
  end
end
