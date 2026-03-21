module Api
  module V1
    module Dashboard
      class PatientAddressesController < BaseController
        before_action :ensure_manage_access!
        before_action :set_patient
        before_action :set_address, only: %i[update destroy set_primary]

        def index
          render_success(data: @patient.patient_addresses.order(created_at: :asc).map { |address| serialize_address(address) })
        end

        def create
          address = @patient.patient_addresses.new(address_params)

          ActiveRecord::Base.transaction do
            if address.is_primary
              @patient.patient_addresses.where(active: true, is_primary: true).update_all(is_primary: false)
            end
            address.save!
          end

          record_audit_event(
            action: "dashboard.patient_address_created",
            resource: @patient,
            metadata: { address_id: address.id, city: address.city, state_code: address.state_code }
          )

          render_success(data: serialize_address(address), status: :created)
        rescue ActiveRecord::RecordInvalid
          render_error(message: "Unable to create address", details: address.errors.full_messages)
        end

        def update
          ActiveRecord::Base.transaction do
            attrs = address_params
            if attrs[:is_primary] == true
              @patient.patient_addresses.where(active: true, is_primary: true).where.not(id: @address.id).update_all(is_primary: false)
            end
            @address.update!(attrs)
          end

          record_audit_event(
            action: "dashboard.patient_address_updated",
            resource: @patient,
            metadata: { address_id: @address.id, city: @address.city, state_code: @address.state_code }
          )

          render_success(data: serialize_address(@address))
        rescue ActiveRecord::RecordInvalid
          render_error(message: "Unable to update address", details: @address.errors.full_messages)
        end

        def set_primary
          ActiveRecord::Base.transaction do
            @patient.patient_addresses.where(active: true, is_primary: true).update_all(is_primary: false)
            @address.update!(is_primary: true, active: true)
          end

          record_audit_event(
            action: "dashboard.patient_address_primary_changed",
            resource: @patient,
            metadata: { address_id: @address.id }
          )

          render_success(data: serialize_address(@address))
        rescue ActiveRecord::RecordInvalid
          render_error(message: "Unable to set primary address", details: @address.errors.full_messages)
        end

        def destroy
          if @address.update(active: false, is_primary: false)
            record_audit_event(
              action: "dashboard.patient_address_deleted",
              resource: @patient,
              metadata: { address_id: @address.id }
            )
            render_success(data: { id: @address.id, deleted: true })
          else
            render_error(message: "Unable to delete address", details: @address.errors.full_messages)
          end
        end

        private

        def ensure_manage_access!
          require_any_role!("admin", "consultant")
        end

        def set_patient
          @patient = ::Patient.find(params[:patient_id])
        rescue ActiveRecord::RecordNotFound
          render_error(message: "Patient not found", status: :not_found)
        end

        def set_address
          @address = @patient.patient_addresses.find(params[:id] || params[:address_id])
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
