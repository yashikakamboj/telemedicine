class Discount < ApplicationRecord
  has_many :package_discounts, dependent: :destroy
  has_many :packages, through: :package_discounts

  enum :kind, {
    fixed: "fixed",
    percent: "percent"
  }, prefix: true

  validates :code, :kind, presence: true
  validates :code, uniqueness: true
end
