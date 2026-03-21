class Tag < ApplicationRecord
  has_many :patient_tags, dependent: :destroy
  has_many :patients, through: :patient_tags

  validates :name, presence: true, uniqueness: true
end
