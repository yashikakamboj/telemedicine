class Package < ApplicationRecord
  belongs_to :pharmacy, optional: true
  has_one_attached :thumbnail

  has_many :package_items, dependent: :destroy
  has_many :package_discounts, dependent: :destroy
  has_many :discounts, through: :package_discounts
  has_many :form_requests, dependent: :nullify
  has_many :subscriptions, dependent: :nullify
  has_many :subscription_items, dependent: :nullify
  has_many :order_items, dependent: :nullify

  validates :name, :service_type, :pharmacy, presence: true
end
