class OrderDispatch < ApplicationRecord
  belongs_to :order
  belongs_to :pharmacy

  enum :status, {
    pending: "pending",
    submitted: "submitted",
    accepted: "accepted",
    failed: "failed"
  }, prefix: true

  validates :idempotency_key, uniqueness: true, allow_nil: true
end
