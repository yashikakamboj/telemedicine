class Invoice < ApplicationRecord
  belongs_to :patient
  belongs_to :order, optional: true
  belongs_to :subscription, optional: true
  belongs_to :form_request, optional: true

  has_many :refunds, dependent: :destroy
  has_many :email_logs, dependent: :nullify
  has_many :sms_logs, dependent: :nullify

  enum :status, {
    draft: "draft",
    open: "open",
    pending: "pending",
    paid: "paid",
    partial_refunded: "partial_refunded",
    refunded: "refunded",
    failed: "failed",
    canceled: "canceled"
  }, prefix: true

  validates :number, presence: true, uniqueness: true
end
