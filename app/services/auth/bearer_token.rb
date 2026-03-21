module Auth
  class BearerToken
    def self.from_request(request)
      auth_header = request.headers["Authorization"].to_s
      return nil if auth_header.blank?

      parts = auth_header.split(" ", 2)
      return nil unless parts.first.to_s.casecmp("Bearer").zero?

      parts.last.to_s.presence
    end
  end
end
