class SmsNotificationJob < ApplicationJob
  queue_as :default

  retry_on StandardError, wait: :polynomially_longer, attempts: 3

  def perform(patient_id:, body:, template_key:, order_id: nil, invoice_id: nil)
    patient = Patient.find_by(id: patient_id)
    return unless patient

    Notifications::SmsSender.call(
      patient: patient,
      body: body,
      template_key: template_key,
      order: Order.find_by(id: order_id),
      invoice: Invoice.find_by(id: invoice_id)
    )
  end
end
