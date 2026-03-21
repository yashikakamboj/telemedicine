module Dashboard
  module FormBuilder
    class FormSerializer
      def self.call(form, include_schema:)
        new(form, include_schema: include_schema).call
      end

      def initialize(form, include_schema:)
        @form = form
        @include_schema = include_schema
      end

      def call
        data = {
          id: form.id,
          slug: form.slug,
          name: form.name,
          description: form.description,
          status: form.status,
          version: form.version,
          first_screen_id: form.first_screen_id,
          settings: form.settings,
          metadata: form.metadata,
          service_type_id: form.service_type_id,
          service_type: serialize_service_type,
          published_at: form.published_at,
          updated_at: form.updated_at,
          created_by_user_id: form.created_by_user_id,
          updated_by_user_id: form.updated_by_user_id
        }

        data[:schema] = form.schema if include_schema
        data
      end

      private

      attr_reader :form, :include_schema

      def serialize_service_type
        return nil unless form.service_type

        {
          id: form.service_type.id,
          name: form.service_type.name,
          slug: form.service_type.slug
        }
      end
    end
  end
end
