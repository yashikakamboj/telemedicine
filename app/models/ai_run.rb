class AiRun < ApplicationRecord
  belongs_to :ai_prompt
  belongs_to :target, polymorphic: true

  enum :status, {
    pending: "pending",
    running: "running",
    completed: "completed",
    failed: "failed"
  }, prefix: true
end
