module FormBuilder
  class CalculationEngine
    TOKEN_PATTERN = /[A-Za-z_][A-Za-z0-9_.]*/.freeze

    def initialize(form_schema:, answers:)
      @schema = form_schema.to_h.deep_stringify_keys
      @answers = answers.to_h.deep_stringify_keys
      @calculations = {}
    end

    def run
      Array(@schema["screens"]).each do |raw_screen|
        screen = raw_screen.to_h.deep_stringify_keys
        Array(screen["calculations"]).each do |raw_calc|
          calc = raw_calc.to_h.deep_stringify_keys
          calc_id = calc["id"].to_s
          formula = calc["formula"].to_s
          next if calc_id.blank? || formula.blank?

          @calculations[calc_id] = evaluate_formula(formula)
        end
      end

      @calculations
    end

    private

    def evaluate_formula(formula)
      age_match = formula.match(/\AAGE\((.+)\)\z/i)
      return compute_age(resolve_value(age_match[1])) if age_match

      expression = formula.dup
      tokens = expression.scan(TOKEN_PATTERN).uniq

      tokens.sort_by(&:length).reverse_each do |token|
        next if token.casecmp("AGE").zero?

        value = resolve_value(token)
        numeric = coerce_numeric(value)
        expression.gsub!(/\b#{Regexp.escape(token)}\b/, numeric.to_s)
      end

      compact = expression.gsub(/\s+/, "")
      return nil unless compact.match?(/\A[0-9.\-+*\/()]+\z/)

      result = eval(expression)
      result.is_a?(Numeric) ? result.round(4) : nil
    rescue StandardError
      nil
    end

    def resolve_value(path)
      key = path.to_s.strip
      return @calculations[key.delete_prefix("calc.")] if key.start_with?("calc.")

      direct = @answers[key]
      return direct unless direct.nil?

      AiPipeline::JsonResolver.fetch(@answers, key)
    end

    def coerce_numeric(value)
      return value if value.is_a?(Numeric)

      Float(value)
    rescue ArgumentError, TypeError
      0
    end

    def compute_age(value)
      date = parse_date(value)
      return nil unless date

      today = Date.current
      age = today.year - date.year
      age -= 1 if today < date + age.years
      age
    end

    def parse_date(value)
      return value.to_date if value.respond_to?(:to_date)

      raw = value.to_s.strip
      return nil if raw.blank?

      Date.strptime(raw, "%m/%d/%Y")
    rescue ArgumentError
      Date.parse(raw)
    rescue StandardError
      nil
    end
  end
end
