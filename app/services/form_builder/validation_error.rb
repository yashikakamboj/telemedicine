module FormBuilder
  class ValidationError < Error
    attr_reader :details

    def initialize(message = "Validation failed", details: nil)
      @details = details
      super(message)
    end
  end
end
