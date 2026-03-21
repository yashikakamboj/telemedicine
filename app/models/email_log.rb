class EmailLog < ApplicationRecord
  belongs_to :patient
  belongs_to :order, optional: true
  belongs_to :invoice, optional: true

  enum :status, {
    queued: "queued",
    sent: "sent",
    failed: "failed",
    delivered: "delivered"
  }, prefix: true
end
