class IntakeFormSession < ApplicationRecord
  class SessionError < StandardError; end

  belongs_to :intake_form_template
  belongs_to :patient, optional: true

  enum :status, {
    in_progress: "in_progress",
    blocked: "blocked",
    completed: "completed",
    abandoned: "abandoned"
  }, prefix: true

  validates :access_token, presence: true, uniqueness: true
  validates :intake_form_version, numericality: { only_integer: true, greater_than: 0 }

  before_validation :apply_defaults, on: :create

  def gate_completed?(gate_name)
    gate_state_for(gate_name)["completed_at"].present?
  end

  def gate_state_for(gate_name)
    gate_state.to_h.fetch(gate_name.to_s, {}).to_h
  end

  def mark_gate!(gate_name, attrs = {})
    key = gate_name.to_s
    current = gate_state.to_h
    current[key] = current.fetch(key, {}).to_h.merge(attrs.stringify_keys)
    self.gate_state = current
  end

  private

  def apply_defaults
    self.access_token = SecureRandom.hex(24) if access_token.blank?
    self.intake_form_version ||= intake_form_template&.version || 1
    self.answers = {} unless answers.is_a?(Hash)
    self.calculations = {} unless calculations.is_a?(Hash)
    self.metadata = {} unless metadata.is_a?(Hash)
    self.gate_state = {} unless gate_state.is_a?(Hash)
    self.flags = [] unless flags.is_a?(Array)
    self.warnings = [] unless warnings.is_a?(Array)
    self.last_activity_at ||= Time.current
  end
end
