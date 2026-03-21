module Api
  module V1
    module ThirdParty
      class HealthController < BaseController
        def show
          render_success(data: {
            service: "telemedicine-api",
            version: "v1",
            status: "ok",
            timestamp: Time.current
          })
        end
      end
    end
  end
end
