module Api
  module V1
    module Dashboard
      class ServiceTypesController < BaseController
        before_action :require_admin!, only: %i[create update destroy]
        before_action :set_service_type, only: %i[show update destroy]

        def index
          scope = ::ServiceType.ordered
          scope = scope.where(active: ActiveModel::Type::Boolean.new.cast(params[:active])) if params[:active].present?
          records, meta = paginate(scope)
          render_success(data: records.map { |record| serialize_service_type(record) }, meta: meta)
        end

        def show
          render_success(data: serialize_service_type(@service_type, detailed: true))
        end

        def create
          record = ::ServiceType.new(service_type_params)
          if record.save
            record_audit_event(action: "dashboard.service_type_created", resource: record, metadata: { slug: record.slug })
            render_success(data: serialize_service_type(record, detailed: true), status: :created)
          else
            render_error(message: "Unable to create service type", details: record.errors.full_messages)
          end
        end

        def update
          if @service_type.update(service_type_params)
            record_audit_event(action: "dashboard.service_type_updated", resource: @service_type, metadata: { slug: @service_type.slug })
            render_success(data: serialize_service_type(@service_type, detailed: true))
          else
            render_error(message: "Unable to update service type", details: @service_type.errors.full_messages)
          end
        end

        def destroy
          if @service_type.destroy
            record_audit_event(action: "dashboard.service_type_deleted", resource: @service_type, metadata: { slug: @service_type.slug })
            render_success(data: { id: @service_type.id, deleted: true })
          else
            render_error(message: "Unable to delete service type", details: @service_type.errors.full_messages)
          end
        end

        private

        def set_service_type
          @service_type = ::ServiceType.find(params[:id])
        end

        def service_type_params
          params.require(:service_type).permit(:name, :slug, :description, :active, :position)
        end

        def serialize_service_type(record, detailed: false)
          data = {
            id: record.id,
            name: record.name,
            slug: record.slug,
            active: record.active,
            position: record.position,
            forms_count: record.intake_form_templates.count
          }
          return data unless detailed

          data.merge(
            description: record.description,
            forms: record.intake_form_templates.order(updated_at: :desc).limit(20).map do |form|
              {
                id: form.id,
                name: form.name,
                slug: form.slug,
                status: form.status,
                updated_at: form.updated_at
              }
            end
          )
        end
      end
    end
  end
end
