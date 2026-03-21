class RenewalRequest < ApplicationRecord
  belongs_to :patient
  belongs_to :subscription, optional: true
  belongs_to :based_on_order, class_name: "Order", optional: true
  belongs_to :reviewed_by_user, class_name: "User", optional: true

  has_many :orders, dependent: :nullify

  enum :status, {
    pending: "pending",
    reviewed: "reviewed",
    approved: "approved",
    rejected: "rejected"
  }, prefix: true
end
