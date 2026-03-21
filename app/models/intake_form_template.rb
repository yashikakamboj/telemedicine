class IntakeFormTemplate < ApplicationRecord
  belongs_to :service_type
  belongs_to :created_by_user, class_name: "User", optional: true
  belongs_to :updated_by_user, class_name: "User", optional: true

  has_many :intake_form_sessions, dependent: :destroy

  enum :status, {
    draft: "draft",
    active: "active",
    archived: "archived"
  }, prefix: true

  scope :published, -> { where(status: "active") }

  validates :slug,
            presence: true,
            uniqueness: true,
            format: { with: /\A[a-z0-9]+(?:-[a-z0-9]+)*\z/, message: "must be lowercase and URL-safe" }
  validates :name, :service_type, presence: true
  validates :version, numericality: { only_integer: true, greater_than: 0 }

  validate :validate_schema_definition

  before_validation :normalize_slug
  before_validation :normalize_json_columns

  def first_screen_id
    screens.first.to_h["id"]
  end

  def screens
    Array(schema.to_h["screens"])
  end

  private

  def normalize_slug
    self.slug = slug.to_s.strip.downcase
  end

  def normalize_json_columns
    self.schema = {} unless schema.is_a?(Hash)
    self.settings = {} unless settings.is_a?(Hash)
    self.metadata = {} unless metadata.is_a?(Hash)
  end

  def validate_schema_definition
    validator = FormBuilder::SchemaValidator.new(schema)
    validator.errors.each { |error| errors.add(:schema, error) }
  end
end
