class AddAssignmentControlsToPackageDiscounts < ActiveRecord::Migration[8.1]
  def change
    add_column :package_discounts, :active, :boolean, default: true, null: false
    add_column :package_discounts, :starts_at, :datetime
    add_column :package_discounts, :ends_at, :datetime
    add_column :package_discounts, :max_applications_per_order, :integer, default: 1, null: false
  end
end
