module Dashboard
  module FormBuilder
    class FormAttributesBuilder
      def self.call(form_params)
        new(form_params).call
      end

      def initialize(form_params)
        @form_params = form_params
      end

      def call
        permitted = form_params.permit(:slug, :name, :description, :status, :service_type_id)

        attrs = {
          slug: permitted[:slug],
          name: permitted[:name],
          description: permitted[:description],
          status: permitted[:status],
          service_type_id: permitted[:service_type_id]
        }

        attrs[:schema] = parse_json_like(form_params[:schema]) if form_params.key?(:schema)
        attrs[:settings] = parse_json_like(form_params[:settings]) if form_params.key?(:settings)
        attrs[:metadata] = parse_json_like(form_params[:metadata]) if form_params.key?(:metadata)

        attrs.compact
      end

      private

      attr_reader :form_params

      def parse_json_like(value)
        return value.to_unsafe_h if value.is_a?(ActionController::Parameters)
        return value.to_h if value.respond_to?(:to_h) && !value.is_a?(Array)

        value.presence || {}
      rescue StandardError
        {}
      end
    end
  end
end
