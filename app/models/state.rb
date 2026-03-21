class State < ApplicationRecord
  self.primary_key = "code"

  has_many :patient_addresses, foreign_key: :state_code, primary_key: :code
  has_many :medication_state_availabilities, foreign_key: :state_code, primary_key: :code
  has_many :pharmacy_state_availabilities, foreign_key: :state_code, primary_key: :code

  validates :code, :name, presence: true
end
