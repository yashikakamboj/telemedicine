module Dashboard
  module FormBuilder
    class PublishForm
      def self.call(form, updated_by_user:)
        new(form, updated_by_user: updated_by_user).call
      end

      def initialize(form, updated_by_user:)
        @form = form
        @updated_by_user = updated_by_user
      end

      def call
        IntakeFormTemplate.transaction do
          IntakeFormTemplate.where(slug: form.slug).where.not(id: form.id).update_all(status: "archived")
          form.update!(
            status: "active",
            published_at: Time.current,
            version: form.version.to_i + 1,
            updated_by_user: updated_by_user
          )
        end

        form
      end

      private

      attr_reader :form, :updated_by_user
    end
  end
end
