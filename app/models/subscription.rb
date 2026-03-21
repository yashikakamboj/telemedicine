class Subscription < ApplicationRecord
  belongs_to :patient
  belongs_to :package, optional: true
  belongs_to :created_by_user, class_name: "User", optional: true

  has_many :subscription_items, dependent: :destroy
  has_many :form_requests, dependent: :nullify
  has_many :follow_up_forms, dependent: :nullify
  has_many :renewal_requests, dependent: :nullify
  has_many :orders, dependent: :nullify
  has_many :invoices, dependent: :nullify

  enum :status, {
    active: "active",
    paused: "paused",
    canceled: "canceled",
    completed: "completed"
  }, prefix: true

  validates :status, presence: true
end
