module Auth
  class TokenService
    class Error < StandardError; end

    ISSUER = "telemedicine-api".freeze
    DEFAULT_TTL = 30.days

    def self.issue_for_user(user, ttl: DEFAULT_TTL)
      issue(subject_id: user.id, subject_type: "user", ttl: ttl)
    end

    def self.issue_for_patient(patient, ttl: DEFAULT_TTL)
      issue(subject_id: patient.id, subject_type: "patient", ttl: ttl)
    end

    def self.verify!(token)
      payload = verifier.verify(token)
      raise Error, "Invalid token payload" unless payload.is_a?(Hash)
      raise Error, "Token issuer mismatch" unless payload["iss"] == ISSUER

      exp = payload["exp"].to_i
      raise Error, "Token expired" if exp <= Time.current.to_i

      payload
    rescue ActiveSupport::MessageVerifier::InvalidSignature
      raise Error, "Invalid token signature"
    end

    def self.issue(subject_id:, subject_type:, ttl: DEFAULT_TTL)
      now = Time.current.to_i
      payload = {
        "iss" => ISSUER,
        "sub" => subject_id,
        "type" => subject_type,
        "iat" => now,
        "exp" => (Time.current + ttl).to_i,
        "jti" => SecureRandom.uuid
      }
      verifier.generate(payload)
    end

    def self.verifier
      @verifier ||= ActiveSupport::MessageVerifier.new(
        Rails.application.secret_key_base,
        digest: "SHA256",
        serializer: JSON
      )
    end
  end
end
