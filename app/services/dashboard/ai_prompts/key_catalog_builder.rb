module Dashboard
  module AiPrompts
    class KeyCatalogBuilder
      def self.call
        new.call
      end

      def call
        { target_types: %w[form_request follow_up_form] }
      end
    end
  end
end
