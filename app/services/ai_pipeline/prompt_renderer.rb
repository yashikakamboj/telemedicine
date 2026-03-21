module AiPipeline
  class PromptRenderer
    def self.render(template:, values: {})
      rendered = template.to_s.dup
      values.each do |key, value|
        rendered.gsub!("{{#{key}}}", value.to_s)
      end
      rendered
    end
  end
end
