class Task < ApplicationRecord
  belongs_to :created_by_user, class_name: "User"
  belongs_to :assigned_to_user, class_name: "User", optional: true
  belongs_to :taskable, polymorphic: true, optional: true

  has_many :task_comments, dependent: :destroy

  enum :status, {
    created: "created",
    in_progress: "in_progress",
    done: "done",
    canceled: "canceled"
  }, prefix: true

  enum :priority, {
    low: "low",
    normal: "normal",
    high: "high",
    urgent: "urgent"
  }, prefix: true

  validates :title, presence: true
end
