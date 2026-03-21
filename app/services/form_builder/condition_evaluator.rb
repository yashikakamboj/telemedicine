require "json"

module FormBuilder
  class ConditionEvaluator
    OPERATOR_PATTERN = /(contains|in|==|!=|<=|>=|<|>)/i

    def initialize(answers:, calculations:, flags:)
      @answers = stringify_hash(answers)
      @calculations = stringify_hash(calculations)
      @flags = Array(flags).map(&:to_s)
    end

    def evaluate(expression, current_answer: nil)
      expr = expression.to_s.strip
      return false if expr.blank?

      parts = expr.split(/\s+(AND|OR)\s+/i)
      return evaluate_atomic(expr, current_answer: current_answer) if parts.length == 1

      result = evaluate_atomic(parts.first, current_answer: current_answer)
      index = 1

      while index < parts.length
        logic = parts[index].to_s.upcase
        atomic_result = evaluate_atomic(parts[index + 1], current_answer: current_answer)
        result = logic == "AND" ? (result && atomic_result) : (result || atomic_result)
        index += 2
      end

      result
    rescue StandardError
      false
    end

    private

    attr_reader :answers, :calculations, :flags

    def evaluate_atomic(expression, current_answer:)
      match = expression.to_s.strip.match(/\A(.+?)\s+(contains|in|==|!=|<=|>=|<|>)\s+(.+)\z/i)
      return false unless match

      left_token = match[1].to_s.strip
      operator = match[2].to_s.downcase
      right_token = match[3].to_s.strip

      left_value = resolve_value(left_token, current_answer: current_answer)
      return false if left_value.nil?

      case operator
      when "contains"
        contains?(left_value, literal_or_value(right_token, current_answer: current_answer))
      when "in"
        in_operator?(left_value, literal_or_value(right_token, current_answer: current_answer))
      when "=="
        comparable_value(left_value) == comparable_value(literal_or_value(right_token, current_answer: current_answer))
      when "!="
        comparable_value(left_value) != comparable_value(literal_or_value(right_token, current_answer: current_answer))
      when "<", ">", "<=", ">="
        numeric_compare(left_value, literal_or_value(right_token, current_answer: current_answer), operator)
      else
        false
      end
    end

    def contains?(left_value, right_value)
      return false if left_value.nil?

      if left_value.is_a?(String) && !right_value.is_a?(Array)
        return left_value.include?(right_value.to_s)
      end

      left_items = Array(left_value).map { |value| comparable_value(value) }
      if right_value.is_a?(Array)
        right_items = right_value.map { |value| comparable_value(value) }
        (left_items & right_items).any?
      else
        left_items.include?(comparable_value(right_value))
      end
    end

    def in_operator?(left_value, right_value)
      return false unless right_value.is_a?(Array)

      right_items = right_value.map { |value| comparable_value(value) }
      right_items.include?(comparable_value(left_value))
    end

    def numeric_compare(left_value, right_value, operator)
      left_num = to_number(left_value)
      right_num = to_number(right_value)
      return false if left_num.nil? || right_num.nil?

      case operator
      when "<" then left_num < right_num
      when ">" then left_num > right_num
      when "<=" then left_num <= right_num
      when ">=" then left_num >= right_num
      else false
      end
    end

    def to_number(value)
      return value if value.is_a?(Numeric)

      Float(value)
    rescue ArgumentError, TypeError
      nil
    end

    def resolve_value(token, current_answer:)
      key = token.to_s.strip
      return current_answer if key == "answer"
      return flags if key == "flags"

      if key.start_with?("calc.")
        return calculations[key.delete_prefix("calc.")] || calculations[key]
      end

      direct = answers[key]
      return direct unless direct.nil?

      AiPipeline::JsonResolver.fetch(answers, key)
    end

    def literal_or_value(token, current_answer:)
      literal = parse_literal(token)
      return literal unless literal == :__form_builder_unparsed__

      resolve_value(token, current_answer: current_answer)
    end

    def parse_literal(raw)
      token = raw.to_s.strip
      return :__form_builder_unparsed__ if token.blank?

      if token.start_with?("\"") && token.end_with?("\"")
        return token[1...-1]
      end

      if token.start_with?("'") && token.end_with?("'")
        return token[1...-1]
      end

      if token.start_with?("[") && token.end_with?("]")
        json = token.gsub("'", "\"")
        return JSON.parse(json)
      end

      return true if token.casecmp("true").zero?
      return false if token.casecmp("false").zero?
      return nil if token.casecmp("null").zero?

      return Integer(token) if token.match?(/\A-?\d+\z/)
      return Float(token) if token.match?(/\A-?\d+\.\d+\z/)

      :__form_builder_unparsed__
    rescue JSON::ParserError
      :__form_builder_unparsed__
    end

    def comparable_value(value)
      case value
      when Numeric then value
      when TrueClass, FalseClass then value
      else
        value.to_s
      end
    end

    def stringify_hash(value)
      value.to_h.deep_stringify_keys
    rescue StandardError
      {}
    end
  end
end
