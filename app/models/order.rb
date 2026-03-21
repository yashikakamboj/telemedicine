class Order < ApplicationRecord
  belongs_to :patient
  belongs_to :form_request, optional: true
  belongs_to :follow_up_form, optional: true
  belongs_to :renewal_request, optional: true
  belongs_to :subscription, optional: true
  belongs_to :pharmacy, optional: true
  belongs_to :created_by_user, class_name: "User", optional: true

  has_many :order_items, dependent: :destroy
  has_many :order_dispatches, dependent: :destroy
  has_many :invoices, dependent: :nullify
  has_many :email_logs, dependent: :nullify
  has_many :sms_logs, dependent: :nullify

  enum :status, {
    draft: "draft",
    placed: "placed",
    submitted_to_pharmacy: "submitted_to_pharmacy",
    fulfilled: "fulfilled",
    canceled: "canceled"
  }, prefix: true

  enum :fulfillment_status, {
    pending: "pending",
    accepted: "accepted",
    shipped: "shipped",
    delivered: "delivered",
    exception: "exception"
  }, prefix: true
end
