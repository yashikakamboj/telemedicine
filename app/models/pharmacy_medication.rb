class PharmacyMedication < ApplicationRecord
  belongs_to :pharmacy
  belongs_to :medication

  validates :medication_id, uniqueness: { scope: :pharmacy_id }
end
