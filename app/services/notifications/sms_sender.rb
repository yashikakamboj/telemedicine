module Notifications
  class SmsSender
    def self.call(patient:, body:, template_key:, order: nil, invoice: nil)
      new(patient:, body:, template_key:, order:, invoice:).call
    end

    def initialize(patient:, body:, template_key:, order: nil, invoice: nil, client: Integrations::Twilio::Client.new)
      @patient = patient
      @body = body
      @template_key = template_key
      @order = order
      @invoice = invoice
      @client = client
    end

    def call
      raise ArgumentError, "Patient phone is missing" if @patient.phone.blank?

      sms_log = SmsLog.create!(
        patient: @patient,
        order: @order,
        invoice: @invoice,
        template_key: @template_key,
        status: "queued",
        payload: { "body" => @body }
      )

      response = @client.send_sms(to: @patient.phone, body: @body)

      if response[:success]
        sms_log.update!(
          status: "sent",
          provider_message_id: response[:message_sid],
          sent_at: Time.current,
          payload: sms_log.payload.merge("provider_response" => response[:response_payload])
        )
      else
        sms_log.update!(
          status: "failed",
          payload: sms_log.payload.merge(
            "provider_response" => response[:response_payload],
            "error" => response[:error]
          )
        )
        raise response[:error].presence || "SMS send failed"
      end

      sms_log
    end
  end
end
