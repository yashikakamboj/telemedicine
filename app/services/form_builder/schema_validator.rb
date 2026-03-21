require "set"

module FormBuilder
  class SchemaValidator
    attr_reader :errors

    def initialize(schema)
      @schema = schema.is_a?(Hash) ? schema.deep_stringify_keys : {}
      @errors = []
      validate
    end

    private

    attr_reader :schema

    def validate
      validate_screens
      validate_eligibility_rules
    end

    def validate_screens
      screens = Array(schema["screens"])
      if screens.empty?
        errors << "must define at least one screen"
        return
      end

      ids = screens.map { |screen| screen.to_h["id"].to_s.strip }.reject(&:blank?)
      duplicate_ids = ids.group_by(&:itself).select { |_id, group| group.size > 1 }.keys
      duplicate_ids.each { |id| errors << "screen id '#{id}' is duplicated" }

      id_set = ids.to_set
      field_ids = Set.new

      screens.each_with_index do |raw_screen, index|
        screen = raw_screen.to_h.deep_stringify_keys
        id = screen["id"].to_s
        type = screen["type"].to_s

        errors << "screen at index #{index} is missing id" if id.blank?
        errors << "screen '#{id.presence || index}' is missing type" if type.blank?

        validate_next_reference(screen["next"], id_set, "screen '#{id}'") if screen["next"].present?

        Array(screen["next_logic"]).each_with_index do |rule, rule_index|
          rule_hash = rule.to_h.deep_stringify_keys
          validate_next_reference(rule_hash["go_to"], id_set, "screen '#{id}' next_logic[#{rule_index}]") if rule_hash["go_to"].present?
          validate_next_reference(rule_hash["else"], id_set, "screen '#{id}' next_logic[#{rule_index}]") if rule_hash["else"].present?
        end

        next unless screen["fields"].present?

        flatten_fields(screen["fields"]).each do |field|
          field_id = field["id"].to_s
          if field_id.blank?
            errors << "screen '#{id}' has a field without id"
            next
          end

          if field_ids.include?(field_id)
            errors << "field id '#{field_id}' is duplicated across the form"
          else
            field_ids << field_id
          end

          next unless %w[single_select multi_select autocomplete].include?(field["type"].to_s)

          validate_select_field(field, "screen '#{id}' field '#{field_id}'")
        end
      end
    end

    def validate_next_reference(target_id, id_set, context)
      return if id_set.include?(target_id.to_s)

      errors << "#{context} references unknown screen '#{target_id}'"
    end

    def validate_select_field(field, context)
      conditional_options = field.dig("conditional_options", "options_map")
      options = Array(field["options"])

      if options.blank? && conditional_options.blank?
        errors << "#{context} must define options or conditional_options"
        return
      end

      Array(options).each do |option|
        value = option.to_h["value"].to_s
        errors << "#{context} has option without value" if value.blank?
      end

      conditional_options.to_h.each_value do |value_options|
        Array(value_options).each do |option|
          value = option.to_h["value"].to_s
          errors << "#{context} conditional option is missing value" if value.blank?
        end
      end
    end

    def flatten_fields(raw_fields)
      Array(raw_fields).flat_map do |entry|
        if entry.is_a?(Array)
          flatten_fields(entry)
        elsif entry.respond_to?(:to_h)
          value = entry.to_h.deep_stringify_keys
          if value["type"].to_s == "medication_details_group"
            [ value ].concat(flatten_fields(value["fields"]))
          else
            [ value ]
          end
        else
          []
        end
      end
    end

    def validate_eligibility_rules
      Array(schema["eligibility_rules"]).each_with_index do |rule, index|
        rule_hash = rule.respond_to?(:to_h) ? rule.to_h : {}
        if rule_hash["if"].to_s.strip.blank?
          errors << "eligibility_rules[#{index}] is missing condition in 'if'"
        end

        if rule_hash["action"].to_s.strip.blank?
          errors << "eligibility_rules[#{index}] is missing action"
        end
      end
    end
  end
end
