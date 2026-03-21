class User < ApplicationRecord
  has_secure_password

  has_many :user_roles, dependent: :destroy
  has_many :roles, through: :user_roles

  has_many :created_subscriptions, class_name: "Subscription", foreign_key: :created_by_user_id, dependent: :nullify
  has_many :reviewed_form_requests, class_name: "FormRequest", foreign_key: :reviewed_by_user_id, dependent: :nullify
  has_many :reviewed_follow_up_forms, class_name: "FollowUpForm", foreign_key: :reviewed_by_user_id, dependent: :nullify
  has_many :reviewed_renewal_requests, class_name: "RenewalRequest", foreign_key: :reviewed_by_user_id, dependent: :nullify
  has_many :created_orders, class_name: "Order", foreign_key: :created_by_user_id, dependent: :nullify
  has_many :initiated_refunds, class_name: "Refund", foreign_key: :initiated_by_user_id, dependent: :nullify
  has_many :created_tasks, class_name: "Task", foreign_key: :created_by_user_id, dependent: :restrict_with_error
  has_many :assigned_tasks, class_name: "Task", foreign_key: :assigned_to_user_id, dependent: :nullify
  has_many :audit_events, class_name: "AuditEvent", foreign_key: :actor_user_id, dependent: :nullify

  has_many :task_comments, dependent: :nullify
  has_many :ai_notes, class_name: "AiNote", foreign_key: :created_by_user_id, dependent: :nullify
  has_many :created_intake_form_templates, class_name: "IntakeFormTemplate", foreign_key: :created_by_user_id, dependent: :nullify
  has_many :updated_intake_form_templates, class_name: "IntakeFormTemplate", foreign_key: :updated_by_user_id, dependent: :nullify

  validates :email, presence: true, uniqueness: true
  validates :first_name, :last_name, presence: true
  validates :password, length: { minimum: 8 }, if: -> { password.present? }

  def role_names
    @role_names ||= roles.pluck(:name)
  end

  def has_role?(name)
    role_names.include?(name.to_s)
  end

  def has_any_role?(*names)
    expected = names.flatten.compact.map(&:to_s)
    return false if expected.empty?

    (role_names & expected).any?
  end
end
