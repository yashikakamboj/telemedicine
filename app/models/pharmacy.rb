class Pharmacy < ApplicationRecord
  has_one_attached :thumbnail

  has_many :pharmacy_medications, dependent: :destroy
  has_many :medications, through: :pharmacy_medications
  has_many :pharmacy_state_availabilities, dependent: :destroy
  has_many :packages, dependent: :nullify
  has_many :form_requests, dependent: :nullify
  has_many :orders, dependent: :nullify
  has_many :order_dispatches, dependent: :restrict_with_error

  enum :fulfillment_mode, {
    api: "api",
    portal: "portal",
    manual: "manual"
  }, prefix: true

  validates :name, presence: true, uniqueness: true
end
