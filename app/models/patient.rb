class Patient < ApplicationRecord
  has_secure_password validations: false

  has_many :patient_addresses, dependent: :destroy
  has_many :patient_tags, dependent: :destroy
  has_many :tags, through: :patient_tags
  has_many :form_requests, dependent: :destroy
  has_many :follow_up_forms, dependent: :destroy
  has_many :subscriptions, dependent: :destroy
  has_many :renewal_requests, dependent: :destroy
  has_many :orders, dependent: :destroy
  has_many :invoices, dependent: :destroy
  has_many :email_logs, dependent: :destroy
  has_many :sms_logs, dependent: :destroy
  has_many :patient_weight_entries, dependent: :destroy
  has_many :intake_form_sessions, dependent: :nullify

  enum :status, {
    active: "active",
    inactive: "inactive",
    archived: "archived"
  }, prefix: true

  validates :email, presence: true, uniqueness: true
  validates :password, length: { minimum: 8 }, if: -> { password.present? }

  def stripe_ready?
    stripe_customer_id.present? && stripe_default_payment_method_id.present?
  end
end
