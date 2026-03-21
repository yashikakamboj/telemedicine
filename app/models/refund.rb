class Refund < ApplicationRecord
  belongs_to :invoice
  belongs_to :initiated_by_user, class_name: "User", optional: true

  enum :status, {
    pending: "pending",
    succeeded: "succeeded",
    failed: "failed"
  }, prefix: true

  validates :amount_cents, numericality: { greater_than: 0 }
end
