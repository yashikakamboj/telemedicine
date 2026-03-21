class AuditEvent < ApplicationRecord
  belongs_to :actor_user, class_name: "User", optional: true

  validates :action, :resource_type, presence: true
end
