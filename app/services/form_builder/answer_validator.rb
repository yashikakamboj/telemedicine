module FormBuilder
  class AnswerValidator
    Result = Struct.new(:answers, :warnings, :errors, keyword_init: true)

    def initialize(screen:, incoming_answers:, existing_answers:, calculations:, flags:)
      @screen = screen.to_h.deep_stringify_keys
      @incoming_answers = stringify_hash(incoming_answers)
      @existing_answers = stringify_hash(existing_answers)
      @calculations = stringify_hash(calculations)
      @flags = Array(flags).map(&:to_s)
      @normalized_answers = {}
      @warnings = []
      @errors = []
    end

    def validate!
      case @screen["type"].to_s
      when "single_select", "autocomplete"
        validate_select_screen(single: true)
      when "multi_select"
        validate_select_screen(single: false)
      when "text", "number", "date"
        field = build_field_from_screen(@screen)
        validate_field(field, allow_value_fallback: true)
      when "composite"
        flatten_fields(@screen["fields"]).each do |field|
          next if field["type"].to_s == "medication_details_group"
          next unless field_visible?(field)

          validate_field(field, allow_value_fallback: false)
        end
      else
        # Content/interstitial/review/terminal/gate screens have no answer payload requirements.
      end

      if @errors.any?
        raise ValidationError.new("Form answers are invalid", details: @errors)
      end

      Result.new(answers: @normalized_answers, warnings: @warnings, errors: [])
    end

    private

    def validate_select_screen(single:)
      field = build_field_from_screen(@screen)
      validate_field(field, allow_value_fallback: true, force_multi: !single)
    end

    def build_field_from_screen(screen)
      screen.to_h.slice(
        "type",
        "required",
        "options",
        "conditional_options",
        "other_text_id",
        "other_text_placeholder",
        "auto_advance",
        "auto_select",
        "validation",
        "conditional_warnings"
      ).merge("id" => (screen["field_id"].presence || screen["id"]))
    end

    def validate_field(field, allow_value_fallback:, force_multi: false)
      field = field.to_h.deep_stringify_keys
      field_id = field["id"].to_s
      field_type = force_multi ? "multi_select" : field["type"].to_s

      return if field_id.blank?

      case field_type
      when "single_select", "autocomplete"
        validate_single_select_field(field, field_id, allow_value_fallback)
      when "multi_select"
        validate_multi_select_field(field, field_id, allow_value_fallback)
      when "password"
        validate_password_field
      when "checkbox", "consent_item"
        validate_checkbox_field(field, field_id, allow_value_fallback)
      when "number"
        validate_number_field(field, field_id, allow_value_fallback)
      else
        validate_text_field(field, field_id, allow_value_fallback)
      end
    end

    def validate_single_select_field(field, field_id, allow_value_fallback)
      value = fetch_incoming_value(field_id, allow_value_fallback: allow_value_fallback)
      options = resolve_options(field)
      allowed_values = options.filter_map { |option| option.to_h["value"].presence&.to_s }

      if blank_value?(value)
        value = auto_select_value(field, options)
      end

      if field["required"] && blank_value?(value)
        @errors << { field: field_id, message: "#{field_id} is required" }
        return
      end

      if value.present? && allowed_values.present? && !allowed_values.include?(value.to_s)
        @errors << { field: field_id, message: "#{field_id} has invalid option" }
        return
      end

      apply_validation_rules(field, value, field_id)
      capture_conditional_warnings(field, value, field_id)
      @normalized_answers[field_id] = value if value.present? || incoming_key_present?(field_id)
      @normalized_answers[field_id] = value if value.present? && !@normalized_answers.key?(field_id)
      handle_other_text(field, selected_values: [ value ].compact)
    end

    def validate_multi_select_field(field, field_id, allow_value_fallback)
      value = fetch_incoming_value(field_id, allow_value_fallback: allow_value_fallback)
      values = normalize_multi_values(value)
      options = resolve_options(field)
      allowed_values = options.filter_map { |option| option.to_h["value"].presence&.to_s }

      if values.empty?
        values = auto_select_values(field, options)
      end

      if field["required"] && values.empty?
        @errors << { field: field_id, message: "#{field_id} is required" }
        return
      end

      invalid_values = values.reject { |selected| allowed_values.include?(selected.to_s) }
      if invalid_values.any? && allowed_values.present?
        @errors << { field: field_id, message: "#{field_id} has invalid options", details: invalid_values }
        return
      end

      capture_conditional_warnings(field, values, field_id)
      @normalized_answers[field_id] = values if values.any? || incoming_key_present?(field_id)
      handle_other_text(field, selected_values: values)
    end

    def validate_checkbox_field(field, field_id, allow_value_fallback)
      raw_value = fetch_incoming_value(field_id, allow_value_fallback: allow_value_fallback)
      value = cast_boolean(raw_value)

      if field["required"] && value != true
        @errors << { field: field_id, message: "#{field_id} must be accepted" }
        return
      end

      return unless incoming_key_present?(field_id) || !raw_value.nil?

      @normalized_answers[field_id] = value
    end

    def validate_password_field
      # Password capture/validation is handled by the auth endpoint.
      # Never persist plain passwords in form answer payloads.
    end

    def validate_number_field(field, field_id, allow_value_fallback)
      raw_value = fetch_incoming_value(field_id, allow_value_fallback: allow_value_fallback)

      if field["required"] && blank_value?(raw_value)
        @errors << { field: field_id, message: "#{field_id} is required" }
        return
      end

      return if blank_value?(raw_value)

      number = Float(raw_value)
      min_value = field["min"] || field.dig("validation", "min")
      max_value = field["max"] || field.dig("validation", "max")

      if min_value.present? && number < min_value.to_f
        @errors << { field: field_id, message: field.dig("validation", "error") || "#{field_id} must be at least #{min_value}" }
      end

      if max_value.present? && number > max_value.to_f
        @errors << { field: field_id, message: field.dig("validation", "error") || "#{field_id} must be at most #{max_value}" }
      end

      apply_validation_rules(field, number, field_id)
      @normalized_answers[field_id] = number
    rescue ArgumentError, TypeError
      @errors << { field: field_id, message: "#{field_id} must be a valid number" }
    end

    def validate_text_field(field, field_id, allow_value_fallback)
      value = fetch_incoming_value(field_id, allow_value_fallback: allow_value_fallback)

      if field["required"] && blank_value?(value)
        @errors << { field: field_id, message: "#{field_id} is required" }
        return
      end

      return if blank_value?(value)

      apply_validation_rules(field, value, field_id)
      @normalized_answers[field_id] = value
    end

    def apply_validation_rules(field, value, field_id)
      rules = field["validation"].to_h.deep_stringify_keys
      return if rules.blank?

      if rules["pattern"].present?
        regex = Regexp.new(rules["pattern"])
        unless value.to_s.match?(regex)
          @errors << { field: field_id, message: rules["error"].presence || "#{field_id} format is invalid" }
          return
        end
      end

      if rules["matches"].present?
        expected = lookup_answer(rules["matches"])
        unless value.to_s == expected.to_s
          @errors << { field: field_id, message: rules["error"].presence || "#{field_id} does not match #{rules['matches']}" }
        end
      end

      less_than_rule = rules["less_than_field"].to_h
      if less_than_rule["field"].present?
        compare_to = lookup_answer(less_than_rule["field"])
        if compare_to.present? && Float(value) >= Float(compare_to)
          @errors << { field: field_id, message: less_than_rule["error"].presence || "#{field_id} must be less than #{less_than_rule['field']}" }
        end
      end

      greater_than_rule = rules["greater_than_field"].to_h
      if greater_than_rule["field"].present?
        compare_to = lookup_answer(greater_than_rule["field"])
        if compare_to.present? && Float(value) <= Float(compare_to)
          @errors << { field: field_id, message: greater_than_rule["error"].presence || "#{field_id} must be greater than #{greater_than_rule['field']}" }
        end
      end

      if rules["min_age"].present? || rules["max_age"].present?
        age = parsed_age(value)
        if age.nil?
          @errors << { field: field_id, message: rules["error"].presence || "#{field_id} must be a valid date" }
          return
        end

        if rules["min_age"].present? && age < rules["min_age"].to_i
          @errors << { field: field_id, message: rules["error"].presence || "#{field_id} does not meet minimum age" }
        end

        if rules["max_age"].present? && age > rules["max_age"].to_i
          @errors << { field: field_id, message: rules["error"].presence || "#{field_id} exceeds maximum age" }
        end
      end
    rescue ArgumentError, TypeError
      @errors << { field: field_id, message: rules["error"].presence || "#{field_id} has invalid value" }
    end

    def handle_other_text(field, selected_values:)
      other_field_id = field["other_text_id"].to_s
      return if other_field_id.blank?

      requires_other = Array(selected_values).map(&:to_s).include?("other")
      other_value = fetch_incoming_value(other_field_id, allow_value_fallback: false)

      if requires_other && blank_value?(other_value)
        @errors << { field: other_field_id, message: "#{other_field_id} is required when 'other' is selected" }
        return
      end

      return if blank_value?(other_value)

      @normalized_answers[other_field_id] = other_value
    end

    def capture_conditional_warnings(field, value, field_id)
      Array(field["conditional_warnings"]).each do |raw_warning|
        warning = raw_warning.to_h.deep_stringify_keys
        trigger = warning["show_if_value"].to_s
        next if trigger.blank?

        should_show = if value.is_a?(Array)
                        value.map(&:to_s).include?(trigger)
                      else
                        value.to_s == trigger
                      end
        next unless should_show

        @warnings << {
          field: field_id,
          type: warning["type"].presence || "warning",
          title: warning["title"],
          message: warning["message"].presence || "Selection requires additional attention"
        }
      end

      @warnings.uniq! { |warning| [ warning[:field], warning[:type], warning[:title], warning[:message] ] }
    end

    def resolve_options(field)
      conditional = field["conditional_options"].to_h.deep_stringify_keys
      return Array(field["options"]).map { |option| option.to_h.deep_stringify_keys } if conditional.blank?

      based_on_field = conditional["based_on"].to_s
      lookup = lookup_answer(based_on_field)
      options_map = conditional["options_map"].to_h.deep_stringify_keys
      mapped = options_map[lookup.to_s]

      Array(mapped.presence || field["options"]).map { |option| option.to_h.deep_stringify_keys }
    end

    def auto_select_value(field, options)
      return nil unless truthy?(field["auto_select"]) || truthy?(field["auto_advance"])

      explicit = options.find { |option| truthy?(option.to_h["auto_select"]) }
      return explicit.to_h["value"] if explicit

      by_condition = options.find do |raw_option|
        option = raw_option.to_h.deep_stringify_keys
        condition = option["auto_select_if"].to_s
        condition.present? && evaluator.evaluate(condition)
      end
      return by_condition.to_h["value"] if by_condition

      options.one? ? options.first.to_h["value"] : nil
    end

    def auto_select_values(field, options)
      return [] unless truthy?(field["auto_select"]) || truthy?(field["auto_advance"])

      explicit = options.select { |option| truthy?(option.to_h["auto_select"]) }
      return explicit.map { |option| option.to_h["value"].to_s } if explicit.any?

      by_condition = options.select do |raw_option|
        option = raw_option.to_h.deep_stringify_keys
        condition = option["auto_select_if"].to_s
        condition.present? && evaluator.evaluate(condition)
      end
      return by_condition.map { |option| option.to_h["value"].to_s } if by_condition.any?

      options.one? ? [ options.first.to_h["value"].to_s ] : []
    end

    def field_visible?(field)
      condition = field.dig("conditional_display", "show_if").presence || field["show_if"].presence
      return true if condition.blank?

      evaluator.evaluate(condition)
    end

    def lookup_answer(key)
      token = key.to_s
      return @normalized_answers[token] if @normalized_answers.key?(token)
      return @incoming_answers[token] if @incoming_answers.key?(token)
      return @existing_answers[token] if @existing_answers.key?(token)

      AiPipeline::JsonResolver.fetch(@existing_answers.merge(@normalized_answers), token)
    end

    def fetch_incoming_value(field_id, allow_value_fallback:)
      return @incoming_answers[field_id] if @incoming_answers.key?(field_id)
      return @incoming_answers[field_id.to_sym] if @incoming_answers.key?(field_id.to_sym)
      return @incoming_answers["value"] if allow_value_fallback && @incoming_answers.key?("value")

      nil
    end

    def incoming_key_present?(field_id)
      @incoming_answers.key?(field_id) || @incoming_answers.key?(field_id.to_sym)
    end

    def normalize_multi_values(value)
      case value
      when nil then []
      when Array then value.map(&:to_s).reject(&:blank?).uniq
      else
        value.to_s.split(",").map(&:strip).reject(&:blank?).uniq
      end
    end

    def cast_boolean(value)
      return value if value == true || value == false

      normalized = value.to_s.strip.downcase
      return true if %w[1 true yes on].include?(normalized)
      return false if %w[0 false no off].include?(normalized)

      nil
    end

    def parsed_age(value)
      date = parse_date(value)
      return nil unless date

      now = Date.current
      age = now.year - date.year
      age -= 1 if now < date + age.years
      age
    end

    def parse_date(value)
      raw = value.to_s.strip
      return nil if raw.blank?

      Date.strptime(raw, "%m/%d/%Y")
    rescue ArgumentError
      Date.parse(raw)
    rescue StandardError
      nil
    end

    def blank_value?(value)
      value.nil? || value == "" || (value.respond_to?(:empty?) && value.empty?)
    end

    def flatten_fields(raw_fields)
      Array(raw_fields).flat_map do |entry|
        if entry.is_a?(Array)
          flatten_fields(entry)
        else
          field = entry.to_h.deep_stringify_keys
          nested = field["type"].to_s == "medication_details_group" ? flatten_fields(field["fields"]) : []
          [ field ] + nested
        end
      end
    end

    def evaluator
      @evaluator ||= ConditionEvaluator.new(
        answers: @existing_answers.merge(@normalized_answers),
        calculations: @calculations,
        flags: @flags
      )
    end

    def truthy?(value)
      value == true || value.to_s.strip.casecmp("true").zero? || value.to_s.strip == "1"
    end

    def stringify_hash(value)
      case value
      when ActionController::Parameters
        value.to_unsafe_h.deep_stringify_keys
      else
        value.to_h.deep_stringify_keys
      end
    rescue StandardError
      {}
    end
  end
end
