module Api
  module V1
    module Patient
      class WeightsController < BaseController
        def index
          entries = current_patient.patient_weight_entries.order(logged_on: :desc)
          render_success(data: entries.map { |entry| serialize_entry(entry) })
        end

        def create
          entry = current_patient.patient_weight_entries.new(weight_params)

          if entry.save
            render_success(data: serialize_entry(entry), status: :created)
          else
            render_error(message: "Unable to save weight", details: entry.errors.full_messages)
          end
        end

        private

        def weight_params
          params.require(:weight_entry).permit(:logged_on, :weight_lbs, :source, :notes)
        end

        def serialize_entry(entry)
          {
            id: entry.id,
            logged_on: entry.logged_on,
            weight_lbs: entry.weight_lbs.to_f,
            source: entry.source,
            notes: entry.notes,
            created_at: entry.created_at
          }
        end
      end
    end
  end
end
