require "json"
require "net/http"
require "uri"

module Integrations
  class HttpClient
    Response = Struct.new(:code, :body, :headers, keyword_init: true)

    def self.post(url:, body:, headers: {}, open_timeout: 10, read_timeout: 30)
      request(:post, url:, body:, headers:, open_timeout:, read_timeout:)
    end

    def self.request(method, url:, body: nil, headers: {}, open_timeout: 10, read_timeout: 30)
      uri = URI.parse(url)

      http = Net::HTTP.new(uri.host, uri.port)
      http.use_ssl = uri.scheme == "https"
      http.open_timeout = open_timeout
      http.read_timeout = read_timeout

      request_class = case method.to_s.downcase
                      when "post" then Net::HTTP::Post
                      when "put" then Net::HTTP::Put
                      when "patch" then Net::HTTP::Patch
                      when "delete" then Net::HTTP::Delete
                      else Net::HTTP::Get
                      end

      req = request_class.new(uri.request_uri)
      headers.each { |key, value| req[key] = value }

      if body.present?
        req["Content-Type"] ||= "application/json"
        req.body = body.is_a?(String) ? body : body.to_json
      end

      res = http.request(req)
      parsed = JSON.parse(res.body) rescue { "raw" => res.body.to_s }

      Response.new(
        code: res.code.to_i,
        body: parsed,
        headers: res.each_header.to_h
      )
    end
  end
end
