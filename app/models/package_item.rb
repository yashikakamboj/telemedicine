class PackageItem < ApplicationRecord
  belongs_to :package
  belongs_to :medication, optional: true

  enum :item_type, {
    medication: "medication",
    addon: "addon"
  }, prefix: true

  validates :title, presence: true
end
