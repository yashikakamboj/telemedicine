class FormRequest < ApplicationRecord
  belongs_to :patient
  belongs_to :subscription, optional: true
  belongs_to :package, optional: true
  belongs_to :pharmacy, optional: true
  belongs_to :selected_medication, class_name: "Medication", optional: true
  belongs_to :reviewed_by_user, class_name: "User", optional: true

  has_many :orders, dependent: :nullify
  has_many :invoices, dependent: :nullify
  has_many :ai_runs, as: :target, dependent: :destroy
  has_many :ai_notes, as: :target, dependent: :destroy
  has_many :follow_up_forms, dependent: :nullify

  enum :request_type, {
    initial: "initial",
    renewal: "renewal"
  }, prefix: true

  enum :status, {
    pending: "pending",
    in_review: "in_review",
    reviewed: "reviewed",
    approved: "approved",
    rejected: "rejected"
  }, prefix: true
end
