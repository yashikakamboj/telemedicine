module Api
  module V1
    module Portfolio
      class AvailabilityController < BaseController
        def show
          medication = ::Medication.find_by!(slug: params[:medication_slug])
          state_code = params[:state_code].to_s.upcase

          med_state = medication.medication_state_availabilities.find_by(state_code: state_code)
          pharmacies = ::Pharmacy.joins(:pharmacy_medications)
                                 .where(active: true, pharmacy_medications: { medication_id: medication.id, active: true })
                                 .includes(:pharmacy_state_availabilities)

          pharmacy_data = pharmacies.map do |pharmacy|
            availability = pharmacy.pharmacy_state_availabilities.find { |ps| ps.state_code == state_code }
            {
              id: pharmacy.id,
              name: pharmacy.name,
              available: availability&.available || false,
              reason_code: availability&.reason_code
            }
          end

          render_success(data: {
            medication: {
              id: medication.id,
              name: medication.name,
              slug: medication.slug,
              state_available: med_state&.available || false,
              reason_code: med_state&.reason_code
            },
            pharmacies: pharmacy_data,
            state_code: state_code
          })
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Medication not found", status: :not_found)
        end
      end
    end
  end
end
