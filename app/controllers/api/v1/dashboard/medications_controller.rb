module Api
  module V1
    module Dashboard
      class MedicationsController < BaseController
        before_action :require_admin!, only: %i[create update]
        before_action :set_medication, only: %i[show update]

        def index
          scope = ::Medication.with_attached_thumbnail.order(:name)
          scope = scope.where(active: ActiveModel::Type::Boolean.new.cast(params[:active])) if params[:active].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |record| serialize_medication(record) }, meta: meta)
        end

        def show
          render_success(data: serialize_medication(@medication, detailed: true))
        end

        def create
          medication = ::Medication.new
          persist_medication!(medication)

          record_audit_event(action: "dashboard.medication_created", resource: medication, metadata: { name: medication.name, slug: medication.slug })
          render_success(data: serialize_medication(medication, detailed: true), status: :created)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to create medication", details: e.record.errors.full_messages)
        end

        def update
          persist_medication!(@medication)

          record_audit_event(action: "dashboard.medication_updated", resource: @medication, metadata: { name: @medication.name, slug: @medication.slug })
          render_success(data: serialize_medication(@medication, detailed: true))
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to update medication", details: e.record.errors.full_messages)
        end

        private

        def set_medication
          @medication = ::Medication.with_attached_thumbnail.find(params[:id])
        rescue ActiveRecord::RecordNotFound
          return render_error(message: "Medication not found", status: :not_found)
        end

        def medication_params
          params.require(:medication).permit(:name, :slug, :form, :strength, :description, :active, :thumbnail, metadata: {})
        end

        def persist_medication!(medication)
          payload = medication_params

          ::Medication.transaction do
            medication.assign_attributes(payload.except(:thumbnail))
            medication.save!
            attach_thumbnail!(medication, payload[:thumbnail])
            medication.reload
          end
        end

        def attach_thumbnail!(medication, upload)
          return if upload.blank?

          medication.thumbnail.purge if medication.thumbnail.attached?
          medication.thumbnail.attach(upload)
        end

        def serialize_medication(record, detailed: false)
          data = {
            id: record.id,
            name: record.name,
            slug: record.slug,
            form: record.form,
            strength: record.strength,
            description: record.description,
            active: record.active,
            thumbnail_url: attachment_url(record.thumbnail),
            created_at: record.created_at,
            updated_at: record.updated_at
          }
          return data unless detailed

          data.merge(
            metadata: record.metadata,
            pharmacy_count: record.pharmacy_medications.where(active: true).count,
            states: record.medication_state_availabilities.where(available: true).pluck(:state_code).sort
          )
        end
      end
    end
  end
end
