module Api
  module V1
    module Patient
      class BillingController < BaseController
        def setup_intent
          result = Integrations::Stripe::Client.new.create_setup_intent(current_patient)

          render_success(data: {
            setup_intent_id: result[:setup_intent_id],
            client_secret: result[:client_secret],
            customer_id: result[:customer_id],
            status: result[:status]
          })
        rescue StandardError => e
          render_error(message: "Unable to create setup intent", details: [e.message])
        end
      end
    end
  end
end
