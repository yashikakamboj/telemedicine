module Api
  module V1
    module Portfolio
      class FormsController < BaseController
        def index
          forms = IntakeFormTemplate.published.includes(:service_type).order(:name)
          forms = forms.joins(:service_type).where(service_types: { slug: params[:service_type].to_s.downcase }) if params[:service_type].present?

          render_success(data: {
            forms: forms.map do |form|
              {
                id: form.id,
                slug: form.slug,
                name: form.name,
                description: form.description,
                version: form.version,
                service_type: form.service_type&.slug,
                service_type_name: form.service_type&.name,
                metadata: form.metadata,
                settings: form.settings,
                first_screen_id: form.first_screen_id
              }
            end
          })
        end

        def show
          form = IntakeFormTemplate.published.find_by(slug: params[:slug].to_s.downcase)
          unless form
            return render_error(message: "Form not found", status: :not_found, code: "form_not_found")
          end

          render_success(data: {
            form: {
              id: form.id,
              slug: form.slug,
              name: form.name,
              description: form.description,
              version: form.version,
              service_type: form.service_type&.slug,
              service_type_name: form.service_type&.name,
              metadata: form.metadata,
              settings: form.settings,
              schema: form.schema,
              first_screen_id: form.first_screen_id
            }
          })
        end
      end
    end
  end
end
