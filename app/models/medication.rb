class Medication < ApplicationRecord
  has_one_attached :thumbnail

  has_many :pharmacy_medications, dependent: :destroy
  has_many :pharmacies, through: :pharmacy_medications
  has_many :medication_state_availabilities, dependent: :destroy
  has_many :package_items, dependent: :nullify
  has_many :order_items, dependent: :nullify
  has_many :subscription_items, dependent: :nullify

  validates :name, :slug, presence: true
  validates :slug, uniqueness: true
end
