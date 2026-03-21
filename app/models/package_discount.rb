class PackageDiscount < ApplicationRecord
  belongs_to :package
  belongs_to :discount

  validates :discount_id, uniqueness: { scope: :package_id }
  validates :max_applications_per_order, numericality: { greater_than: 0, only_integer: true }
end
