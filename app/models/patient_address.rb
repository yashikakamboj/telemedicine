class PatientAddress < ApplicationRecord
  belongs_to :patient
  belongs_to :state, foreign_key: :state_code, primary_key: :code, optional: true

  enum :address_type, {
    shipping: "shipping",
    billing: "billing",
    home: "home",
    other: "other"
  }, prefix: true

  validates :line1, :city, :state_code, :postal_code, :country_code, presence: true
end
