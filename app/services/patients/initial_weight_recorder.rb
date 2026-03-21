module Patients
  class InitialWeightRecorder
    MAX_REASONABLE_WEIGHT_LBS = 1000.0

    WEIGHT_PATHS = [
      "current_weight_lbs",
      "weight_lbs",
      "current_weight",
      "body_weight_lbs",
      "body_weight",
      "weight"
    ].freeze

    def self.call(patient:, form_data:, logged_on:, source: "initial_submission")
      new(patient:, form_data:, logged_on:, source:).call
    end

    def initialize(patient:, form_data:, logged_on:, source:)
      @patient = patient
      @form_data = form_data.to_h.deep_stringify_keys
      @logged_on = logged_on.to_date
      @source = source
    end

    def call
      weight_lbs = resolve_weight_lbs
      return nil if weight_lbs.blank?

      entry = @patient.patient_weight_entries.find_or_initialize_by(logged_on: @logged_on)
      return entry if entry.persisted?

      entry.weight_lbs = weight_lbs
      entry.source = @source
      entry.notes = "Captured from initial form submission"
      entry.save!
      entry
    end

    private

    def resolve_weight_lbs
      WEIGHT_PATHS.each do |path|
        value = AiPipeline::JsonResolver.fetch(@form_data, path)
        parsed = parse_weight(value)
        return parsed if parsed.present?
      end

      fallback_weight_from_keys
    end

    def fallback_weight_from_keys
      candidates = flatten_values(@form_data).select do |key, _value|
        key.match?(/(^|\.)((current|body|starting)_)?weight(_lbs)?$/i)
      end

      candidates.each do |_key, value|
        parsed = parse_weight(value)
        return parsed if parsed.present?
      end

      nil
    end

    def flatten_values(value, prefix = nil, out = [])
      case value
      when Hash
        value.each do |key, item|
          next_prefix = [prefix, key].compact.join(".")
          flatten_values(item, next_prefix, out)
        end
      when Array
        value.each_with_index do |item, idx|
          next_prefix = [prefix, idx].compact.join(".")
          flatten_values(item, next_prefix, out)
        end
      else
        out << [prefix.to_s, value]
      end
      out
    end

    def parse_weight(value)
      raw = value.to_s.strip
      return nil if raw.blank?

      normalized = raw.gsub(/[^0-9.\-]/, "")
      return nil if normalized.blank?

      weight = normalized.to_f
      return nil unless weight.positive?
      return nil if weight > MAX_REASONABLE_WEIGHT_LBS

      weight.round(2)
    end
  end
end
