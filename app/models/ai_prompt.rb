class AiPrompt < ApplicationRecord
  has_many :ai_prompt_bindings, dependent: :destroy
  has_many :ai_runs, dependent: :nullify
  has_many :ai_notes, dependent: :nullify

  validates :name, :target_type, :prompt_template, presence: true
  validates :target_type, inclusion: { in: %w[form_request follow_up_form] }
end
