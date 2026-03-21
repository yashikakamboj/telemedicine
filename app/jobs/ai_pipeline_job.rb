class AiPipelineJob < ApplicationJob
  queue_as :default

  retry_on StandardError, wait: :polynomially_longer, attempts: 3

  def perform(target_type, target_id, triggered_by_user_id: nil)
    klass = target_type.to_s.safe_constantize
    return unless klass

    target = klass.find_by(id: target_id)
    return unless target

    AiPipeline::Executor.call(target: target, triggered_by_user_id: triggered_by_user_id)
  end
end
