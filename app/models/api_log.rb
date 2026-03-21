class ApiLog < ApplicationRecord
  enum :kind, {
    api: "api",
    webhook: "webhook"
  }, prefix: true
end
