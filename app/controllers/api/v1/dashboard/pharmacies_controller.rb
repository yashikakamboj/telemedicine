module Api
  module V1
    module Dashboard
      class PharmaciesController < BaseController
        before_action :require_admin!, only: %i[create update]
        before_action :set_pharmacy, only: %i[show update]

        def index
          scope = ::Pharmacy.includes(:pharmacy_state_availabilities, pharmacy_medications: { medication: { thumbnail_attachment: :blob } }).with_attached_thumbnail.order(:name)
          scope = scope.where(active: ActiveModel::Type::Boolean.new.cast(params[:active])) if params[:active].present?

          records, meta = paginate(scope)
          render_success(data: records.map { |record| serialize_pharmacy(record) }, meta: meta)
        end

        def show
          render_success(data: serialize_pharmacy(@pharmacy, detailed: true))
        end

        def create
          pharmacy = ::Pharmacy.new
          persist_pharmacy!(pharmacy)

          record_audit_event(action: "dashboard.pharmacy_created", resource: pharmacy, metadata: { name: pharmacy.name })
          render_success(data: serialize_pharmacy(pharmacy, detailed: true), status: :created)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to create pharmacy", details: e.record.errors.full_messages)
        end

        def update
          persist_pharmacy!(@pharmacy)

          record_audit_event(action: "dashboard.pharmacy_updated", resource: @pharmacy, metadata: { name: @pharmacy.name })
          render_success(data: serialize_pharmacy(@pharmacy, detailed: true))
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to update pharmacy", details: e.record.errors.full_messages)
        end

        private

        def set_pharmacy
          @pharmacy = ::Pharmacy.includes(:pharmacy_state_availabilities, pharmacy_medications: { medication: { thumbnail_attachment: :blob } }).with_attached_thumbnail.find(params[:id])
        rescue ActiveRecord::RecordNotFound
          return render_error(message: "Pharmacy not found", status: :not_found)
        end

        def pharmacy_params
          params.require(:pharmacy).permit(
            :name,
            :description,
            :fulfillment_mode,
            :api_base_url,
            :active,
            :thumbnail,
            metadata: {},
            medication_ids: [],
            state_codes: []
          )
        end

        def persist_pharmacy!(pharmacy)
          payload = pharmacy_params
          medication_ids = normalize_uuid_array(payload.delete(:medication_ids))
          state_codes = normalize_state_codes(payload.delete(:state_codes))

          unknown_medication_ids = medication_ids - ::Medication.where(id: medication_ids).pluck(:id)
          if unknown_medication_ids.any?
            pharmacy.errors.add(:base, "Pharmacy references unknown medications")
            raise ActiveRecord::RecordInvalid, pharmacy
          end

          ::Pharmacy.transaction do
            pharmacy.assign_attributes(payload)
            pharmacy.save!
            attach_thumbnail!(pharmacy, payload[:thumbnail])
            sync_medications!(pharmacy: pharmacy, medication_ids: medication_ids)
            sync_states!(pharmacy: pharmacy, state_codes: state_codes)
            pharmacy.reload
          end
        end

        def attach_thumbnail!(pharmacy, upload)
          return if upload.blank?

          pharmacy.thumbnail.purge if pharmacy.thumbnail.attached?
          pharmacy.thumbnail.attach(upload)
        end

        def sync_medications!(pharmacy:, medication_ids:)
          pharmacy.pharmacy_medications.where.not(medication_id: medication_ids).delete_all

          medication_ids.each do |medication_id|
            record = pharmacy.pharmacy_medications.find_or_initialize_by(medication_id: medication_id)
            record.active = true
            record.rules = {} unless record.rules.is_a?(Hash)
            record.save!
          end
        end

        def sync_states!(pharmacy:, state_codes:)
          pharmacy.pharmacy_state_availabilities.where.not(state_code: state_codes).delete_all

          state_codes.each do |state_code|
            record = pharmacy.pharmacy_state_availabilities.find_or_initialize_by(state_code: state_code)
            record.available = true
            record.rules = {} unless record.rules.is_a?(Hash)
            record.save!
          end
        end

        def normalize_uuid_array(values)
          Array(values).map(&:to_s).map(&:strip).reject(&:blank?).uniq
        end

        def normalize_state_codes(values)
          Array(values).map { |code| code.to_s.strip.upcase }.reject(&:blank?).uniq
        end

        def serialize_pharmacy(record, detailed: false)
          active_medication_links = record.pharmacy_medications.select(&:active)
          medication_ids = active_medication_links.map(&:medication_id)

          data = {
            id: record.id,
            name: record.name,
            description: record.description,
            fulfillment_mode: record.fulfillment_mode,
            api_base_url: record.api_base_url,
            active: record.active,
            thumbnail_url: attachment_url(record.thumbnail),
            medication_ids: medication_ids,
            states: record.pharmacy_state_availabilities.select(&:available).map(&:state_code).sort,
            created_at: record.created_at,
            updated_at: record.updated_at
          }
          return data unless detailed

          data.merge(
            metadata: record.metadata,
            medications: active_medication_links.filter_map do |link|
              med = link.medication
              next if med.blank?

              {
                id: med.id,
                name: med.name,
                slug: med.slug,
                thumbnail_url: attachment_url(med.thumbnail)
              }
            end.sort_by { |entry| entry[:name].to_s.downcase }
          )
        end
      end
    end
  end
end
