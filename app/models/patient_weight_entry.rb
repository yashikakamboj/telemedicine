class PatientWeightEntry < ApplicationRecord
  belongs_to :patient

  validates :logged_on, :weight_lbs, presence: true
  validates :logged_on, uniqueness: { scope: :patient_id }
end
