module Dashboard
  module AiPrompts
    class UpsertPrompt
      def self.create!(attributes)
        new(attributes).create!
      end

      def self.update!(prompt, attributes, update_bindings: true)
        new(attributes, prompt: prompt, update_bindings: update_bindings).update!
      end

      def initialize(attributes, prompt: nil, update_bindings: true)
        @attributes = attributes.to_h.deep_dup
        @prompt = prompt
        @update_bindings = update_bindings
      end

      def create!
        bindings_attrs = consume_bindings
        created_prompt = nil

        ActiveRecord::Base.transaction do
          created_prompt = ::AiPrompt.new(attributes)
          created_prompt.version = next_version(created_prompt.name, created_prompt.target_type) if created_prompt.version.blank?
          created_prompt.save!
          replace_bindings!(created_prompt, bindings_attrs)
        end

        created_prompt
      end

      def update!
        raise ActiveRecord::RecordNotFound, "AI prompt not found" if prompt.blank?

        bindings_attrs = consume_bindings
        ActiveRecord::Base.transaction do
          prompt.update!(attributes)
          replace_bindings!(prompt, bindings_attrs) if update_bindings
        end

        prompt
      end

      private

      attr_reader :attributes, :prompt, :update_bindings

      def consume_bindings
        Array(attributes.delete("bindings") || attributes.delete(:bindings))
      end

      def replace_bindings!(target_prompt, bindings_attrs)
        target_prompt.ai_prompt_bindings.destroy_all

        bindings_attrs.each do |raw|
          attrs = raw.to_h.deep_dup
          attrs["target_type"] = target_prompt.target_type
          target_prompt.ai_prompt_bindings.create!(attrs.except("id", :id))
        end
      end

      def next_version(name, target_type)
        current_max = ::AiPrompt.where(name: name, target_type: target_type).maximum(:version) || 0
        current_max + 1
      end
    end
  end
end
