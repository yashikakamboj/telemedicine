class SubscriptionItem < ApplicationRecord
  belongs_to :subscription
  belongs_to :package, optional: true
  belongs_to :medication, optional: true

  enum :item_type, {
    package: "package",
    medication: "medication",
    addon: "addon"
  }, prefix: true
end
