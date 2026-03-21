class ServiceType < ApplicationRecord
  has_many :intake_form_templates, dependent: :restrict_with_error

  validates :name, :slug, presence: true
  validates :slug, uniqueness: true, format: { with: /\A[a-z0-9]+(?:-[a-z0-9]+)*\z/, message: "must be lowercase and URL-safe" }

  scope :active, -> { where(active: true) }
  scope :ordered, -> { order(active: :desc, position: :asc, name: :asc) }
end
