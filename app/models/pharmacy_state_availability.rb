class PharmacyStateAvailability < ApplicationRecord
  belongs_to :pharmacy
  belongs_to :state, foreign_key: :state_code, primary_key: :code

  validates :state_code, uniqueness: { scope: :pharmacy_id }
end
