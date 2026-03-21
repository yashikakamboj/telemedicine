class AiNote < ApplicationRecord
  belongs_to :target, polymorphic: true
  belongs_to :ai_prompt, optional: true
  belongs_to :created_by_user, class_name: "User", optional: true

  enum :note_type, {
    summary: "summary",
    clinical_note: "clinical_note",
    patient_message: "patient_message"
  }, prefix: true
end
