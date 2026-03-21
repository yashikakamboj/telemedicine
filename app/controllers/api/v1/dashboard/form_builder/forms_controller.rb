module Api
  module V1
    module Dashboard
      module FormBuilder
        class FormsController < Api::V1::Dashboard::BaseController
          before_action :set_form, only: %i[show update publish archive]

          def index
            scope = IntakeFormTemplate.includes(:service_type).order(updated_at: :desc)
            scope = scope.where(service_type_id: params[:service_type_id]) if params[:service_type_id].present?
            records, meta = paginate(scope)
            render_success(data: { forms: records.map { |form| serialize_form(form, include_schema: false) } }, meta: meta)
          end

          def show
            render_success(data: { form: serialize_form(@form, include_schema: true) })
          end

          def create
            form = IntakeFormTemplate.new(form_attributes)
            form.created_by_user = current_user
            form.updated_by_user = current_user

            if form.save
              record_audit_event(
                action: "form_builder.form_created",
                resource: form,
                metadata: { slug: form.slug, status: form.status }
              )
              render_success(data: { form: serialize_form(form, include_schema: true) }, status: :created)
            else
              render_error(message: "Unable to create form", details: form.errors.full_messages)
            end
          end

          def update
            @form.assign_attributes(form_attributes)
            @form.updated_by_user = current_user

            if @form.save
              record_audit_event(
                action: "form_builder.form_updated",
                resource: @form,
                metadata: { slug: @form.slug, status: @form.status }
              )
              render_success(data: { form: serialize_form(@form, include_schema: true) })
            else
              render_error(message: "Unable to update form", details: @form.errors.full_messages)
            end
          end

          def publish
            ::Dashboard::FormBuilder::PublishForm.call(@form, updated_by_user: current_user)

            record_audit_event(
              action: "form_builder.form_published",
              resource: @form,
              metadata: { slug: @form.slug, version: @form.version }
            )

            render_success(data: { form: serialize_form(@form.reload, include_schema: true) })
          rescue ActiveRecord::RecordInvalid => e
            render_error(message: "Unable to publish form", details: e.record.errors.full_messages)
          end

          def archive
            @form.update(status: "archived", updated_by_user: current_user)
            record_audit_event(
              action: "form_builder.form_archived",
              resource: @form,
              metadata: { slug: @form.slug }
            )
            render_success(data: { form: serialize_form(@form.reload, include_schema: false) })
          end

          private

          def set_form
            @form = IntakeFormTemplate.find(params[:id])
          end

          def form_attributes
            ::Dashboard::FormBuilder::FormAttributesBuilder.call(params.require(:form))
          end

          def serialize_form(form, include_schema:)
            ::Dashboard::FormBuilder::FormSerializer.call(form, include_schema: include_schema)
          end
        end
      end
    end
  end
end
