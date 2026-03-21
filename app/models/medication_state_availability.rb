class MedicationStateAvailability < ApplicationRecord
  belongs_to :medication
  belongs_to :state, foreign_key: :state_code, primary_key: :code

  validates :state_code, uniqueness: { scope: :medication_id }
end
