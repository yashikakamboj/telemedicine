class FollowUpForm < ApplicationRecord
  belongs_to :patient
  belongs_to :form_request, optional: true
  belongs_to :subscription, optional: true
  belongs_to :reviewed_by_user, class_name: "User", optional: true

  has_many :orders, dependent: :nullify
  has_many :ai_runs, as: :target, dependent: :destroy
  has_many :ai_notes, as: :target, dependent: :destroy

  enum :status, {
    pending: "pending",
    in_review: "in_review",
    reviewed: "reviewed",
    approved: "approved",
    rejected: "rejected"
  }, prefix: true
end
