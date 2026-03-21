class PharmacyDispatchJob < ApplicationJob
  queue_as :default

  retry_on PharmacyDispatch::RetryableError, wait: :polynomially_longer, attempts: 5

  def perform(order_id, force: false)
    order = Order.find(order_id)
    dispatch = PharmacyDispatch::Submitter.call(order: order, force: force)

    if dispatch.status.in?(%w[submitted accepted]) && order.patient.phone.present?
      SmsNotificationJob.perform_later(
        patient_id: order.patient_id,
        order_id: order.id,
        body: "Your medication order has been sent to pharmacy for fulfillment.",
        template_key: "order_submitted_to_pharmacy"
      )
    end
  end
end
