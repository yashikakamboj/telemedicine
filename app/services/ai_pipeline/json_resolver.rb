module AiPipeline
  class JsonResolver
    def self.fetch(data, path)
      return nil if path.blank?

      path.to_s.split(".").reduce(data) do |memo, key|
        return nil if memo.nil?

        if memo.is_a?(Array) && integer_string?(key)
          memo[key.to_i]
        elsif memo.is_a?(Hash)
          memo[key] || memo[key.to_sym]
        else
          nil
        end
      end
    end

    def self.integer_string?(value)
      value.match?(/\A\d+\z/)
    end
  end
end
