class AddDescriptionsAndDurationPricing < ActiveRecord::Migration[8.1]
  def change
    add_column :medications, :description, :text
    add_column :pharmacies, :description, :text
    add_column :packages, :description, :text
    add_column :packages, :duration_prices_cents, :jsonb, default: {}, null: false
  end
end
