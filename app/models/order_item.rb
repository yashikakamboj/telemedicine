class OrderItem < ApplicationRecord
  belongs_to :order
  belongs_to :package, optional: true
  belongs_to :medication, optional: true
  belongs_to :parent_order_item, class_name: "OrderItem", optional: true

  has_many :child_order_items, class_name: "OrderItem", foreign_key: :parent_order_item_id, dependent: :nullify

  enum :item_type, {
    package: "package",
    medication: "medication",
    addon: "addon"
  }, prefix: true
end
