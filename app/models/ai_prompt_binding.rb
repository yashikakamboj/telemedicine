class AiPromptBinding < ApplicationRecord
  UUID_REGEX = /\A[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/i

  belongs_to :ai_prompt

  validates :target_type, :output_key, presence: true
  validates :output_key, uniqueness: { scope: %i[target_type ai_prompt_id] }
  validate :form_template_ids_must_be_array

  before_validation :normalize_form_template_ids!

  def applies_to_target?(target)
    matches_form_template?(target)
  end

  def normalized_form_template_ids
    Array(form_template_ids).filter_map do |entry|
      value = entry.to_s.strip
      value if value.match?(UUID_REGEX)
    end.uniq
  end

  private

  def form_template_ids_must_be_array
    errors.add(:form_template_ids, "must be an array") unless form_template_ids.is_a?(Array)
  end

  def normalize_form_template_ids!
    self.form_template_ids = normalized_form_template_ids
  end

  def matches_form_template?(target)
    ids = normalized_form_template_ids
    return true if ids.empty?

    target_form_template_id = extract_target_form_template_id(target)
    return false if target_form_template_id.blank?

    ids.include?(target_form_template_id)
  end

  def extract_target_form_template_id(target)
    data = target.respond_to?(:form_data) ? (target.form_data || {}) : {}
    builder_payload = data["_form_builder"] || data[:_form_builder] || {}

    form_template_id =
      builder_payload["template_id"] ||
      builder_payload[:template_id] ||
      data["intake_form_template_id"] ||
      data[:intake_form_template_id]

    if form_template_id.blank? && target.respond_to?(:form_request) && target.form_request.present?
      source_data = target.form_request.form_data || {}
      source_builder_payload = source_data["_form_builder"] || source_data[:_form_builder] || {}
      form_template_id = source_builder_payload["template_id"] || source_builder_payload[:template_id]
    end

    form_template_id.to_s.strip.presence
  end
end
