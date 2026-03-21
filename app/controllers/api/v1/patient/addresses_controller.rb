module Api
  module V1
    module Patient
      class AddressesController < BaseController
        before_action :set_address, only: %i[update destroy set_primary]

        def index
          render_success(data: current_patient.patient_addresses.order(created_at: :asc).map { |address| serialize_address(address) })
        end

        def create
          address = current_patient.patient_addresses.new(address_params)

          ActiveRecord::Base.transaction do
            if address.is_primary
              current_patient.patient_addresses.where(active: true, is_primary: true).update_all(is_primary: false)
            end
            address.save!
          end

          render_success(data: serialize_address(address), status: :created)
        rescue ActiveRecord::RecordInvalid
          render_error(message: "Unable to create address", details: address.errors.full_messages)
        end

        def update
          ActiveRecord::Base.transaction do
            attrs = address_params
            if attrs[:is_primary] == true
              current_patient.patient_addresses.where(active: true, is_primary: true).where.not(id: @address.id).update_all(is_primary: false)
            end
            @address.update!(attrs)
          end

          render_success(data: serialize_address(@address))
        rescue ActiveRecord::RecordInvalid
          render_error(message: "Unable to update address", details: @address.errors.full_messages)
        end

        def set_primary
          ActiveRecord::Base.transaction do
            current_patient.patient_addresses.where(active: true, is_primary: true).update_all(is_primary: false)
            @address.update!(is_primary: true, active: true)
          end
          render_success(data: serialize_address(@address))
        rescue ActiveRecord::RecordInvalid
          render_error(message: "Unable to set primary address", details: @address.errors.full_messages)
        end

        def destroy
          if @address.update(active: false, is_primary: false)
            render_success(data: { id: @address.id, deleted: true })
          else
            render_error(message: "Unable to delete address", details: @address.errors.full_messages)
          end
        end

        private

        def set_address
          @address = current_patient.patient_addresses.find(params[:id])
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Address not found", status: :not_found)
        end

        def address_params
          params.require(:address).permit(
            :address_type,
            :line1,
            :line2,
            :city,
            :state_code,
            :postal_code,
            :country_code,
            :is_primary,
            :active,
            metadata: {}
          )
        end

        def serialize_address(address)
          {
            id: address.id,
            address_type: address.address_type,
            line1: address.line1,
            line2: address.line2,
            city: address.city,
            state_code: address.state_code,
            postal_code: address.postal_code,
            country_code: address.country_code,
            is_primary: address.is_primary,
            active: address.active,
            metadata: address.metadata
          }
        end
      end
    end
  end
end
