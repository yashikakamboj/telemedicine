module PharmacyDispatch
  class Router
    def self.provider_for(pharmacy:)
      provider = pharmacy.metadata["provider"].to_s.downcase

      case provider
      when "absolute_rx", "absoluterx"
        Providers::AbsoluteRxProvider.new(pharmacy)
      when "lifefile", "hallandale", "vios"
        Providers::LifefileProvider.new(pharmacy)
      when "boothwyn"
        Providers::BoothwynProvider.new(pharmacy)
      when "pharmacy_hub", "the_pharmacy_hub"
        Providers::PharmacyHubProvider.new(pharmacy)
      else
        Providers::GenericProvider.new(pharmacy)
      end
    end
  end
end
