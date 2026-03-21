# frozen_string_literal: true

ActiveRecord::Base.transaction do
  # States
  %w[CA TX FL NY NJ].each do |code|
    State.find_or_create_by!(code: code) do |s|
      s.name = code
      s.active = true
    end
  end

  # Medications
  meds = {
    "semaglutide" => "Semaglutide",
    "tirzepatide" => "Tirzepatide",
    "liraglutide" => "Liraglutide",
    "ondansetron" => "Ondansetron"
  }

  med_records = {}
  meds.each do |slug, name|
    med_records[slug] = Medication.find_or_create_by!(slug: slug) do |m|
      m.name = name
      m.form = "injectable"
      m.strength = "varies"
      m.active = true
      m.metadata = {}
    end
  end

  # Pharmacies
  pharmacy_defs = [
    {
      key: "hallandale",
      name: "Hallandale",
      provider: "lifefile",
      mode: "api",
      base: ENV["DEMO_LIFEFILE_BASE_URL"].presence || "https://api.hallandale.example",
      meta: { "provider" => "hallandale", "practice_id" => 1192235 }
    },
    {
      key: "absolute_rx",
      name: "AbsoluteRx",
      provider: "absolute_rx",
      mode: "api",
      base: ENV["DEMO_ABSOLUTE_BASE_URL"].presence || "https://api.absoluterx.example",
      meta: { "provider" => "absolute_rx", "physician_id" => "3780" }
    },
    {
      key: "boothwyn",
      name: "Boothwyn",
      provider: "boothwyn",
      mode: "api",
      base: ENV["DEMO_BOOTHWYN_BASE_URL"].presence || "https://api.boothwyn.example",
      meta: { "provider" => "boothwyn" }
    }
  ]

  pharmacy_records = {}
  pharmacy_defs.each do |p|
    pharmacy = Pharmacy.find_or_create_by!(name: p[:name]) do |x|
      x.active = true
      x.fulfillment_mode = p[:mode]
      x.api_base_url = p[:base]
      x.metadata = p[:meta]
    end
    pharmacy.update!(metadata: pharmacy.metadata.to_h.merge(p[:meta]))
    pharmacy_records[p[:key]] = pharmacy

    %w[CA TX FL NY NJ].each do |state_code|
      PharmacyStateAvailability.find_or_create_by!(pharmacy_id: pharmacy.id, state_code: state_code) do |a|
        a.available = true
        a.rules = {}
      end
    end
  end

  # Medication availability + pharmacy medication matrix
  med_records.each_value do |med|
    %w[CA TX FL NY NJ].each do |state_code|
      MedicationStateAvailability.find_or_create_by!(medication_id: med.id, state_code: state_code) do |a|
        a.available = true
        a.rules = {}
      end
    end

    pharmacy_records.each_value do |pharmacy|
      PharmacyMedication.find_or_create_by!(pharmacy_id: pharmacy.id, medication_id: med.id) do |pm|
        pm.active = true
        pm.rules = {}
      end
    end
  end

  # Packages
  packages = [
    {
      name: "GLP-1 Starter 1 Month",
      service_type: "weight_loss",
      price: 24900,
      pharmacy_key: "hallandale",
      starter: true,
      duration: 1,
      primary_med_slug: "semaglutide"
    },
    {
      name: "GLP-1 Transformation 3 Month",
      service_type: "weight_loss",
      price: 69900,
      pharmacy_key: "absolute_rx",
      starter: false,
      duration: 3,
      primary_med_slug: "tirzepatide"
    },
    {
      name: "GLP-1 Maintenance 6 Month",
      service_type: "weight_loss",
      price: 129900,
      pharmacy_key: "boothwyn",
      starter: false,
      duration: 6,
      primary_med_slug: "semaglutide"
    }
  ]

  package_records = {}
  packages.each do |p|
    pkg = Package.find_or_create_by!(name: p[:name]) do |x|
      x.service_type = p[:service_type]
      x.pharmacy_id = pharmacy_records.fetch(p[:pharmacy_key]).id
      x.starter_package = p[:starter]
      x.active = true
      x.base_price_cents = p[:price]
      x.metadata = { "default_duration_months" => p[:duration] }
    end

    pkg.update!(metadata: pkg.metadata.to_h.merge("default_duration_months" => p[:duration]))

    primary_med = med_records.fetch(p[:primary_med_slug])

    primary_item = pkg.package_items.find_or_initialize_by(title: "#{primary_med.name} Primary")
    primary_item.assign_attributes(
      medication_id: primary_med.id,
      item_type: "medication",
      sku: "#{p[:primary_med_slug].upcase}-#{p[:duration]}M",
      quantity: p[:duration],
      unit: "vial",
      position: 1,
      is_primary: true,
      unit_price_cents: p[:price],
      metadata: { "directions" => "Use as directed" }
    )
    primary_item.save!

    addon_item = pkg.package_items.find_or_initialize_by(title: "Nausea Support Add-on")
    addon_item.assign_attributes(
      medication_id: med_records.fetch("ondansetron").id,
      item_type: "addon",
      sku: "ADDON-OND-01",
      quantity: 1,
      unit: "pack",
      position: 2,
      is_primary: false,
      unit_price_cents: 2900,
      metadata: { "category" => "upsell" }
    )
    addon_item.save!

    package_records[p[:name]] = pkg
  end

  # Discount
  discount = Discount.find_or_create_by!(code: "WELCOME10") do |d|
    d.kind = "percent"
    d.percent_value = 10
    d.active = true
    d.rules = {}
  end

  PackageDiscount.find_or_create_by!(package_id: package_records["GLP-1 Starter 1 Month"].id, discount_id: discount.id) do |pd|
    pd.auto_applied = false
    pd.priority = 100
  end

  # Roles + admin user
  admin_role = Role.find_or_create_by!(name: "admin") { |r| r.description = "System admin" }
  consultant_role = Role.find_or_create_by!(name: "consultant") { |r| r.description = "Clinical consultant" }

  admin = User.find_or_initialize_by(email: "admin@telemedicine.test")
  admin.first_name = "Admin"
  admin.last_name = "Telemedicine"
  admin.phone = "9999999999"
  admin.active = true
  admin.password = "Password@123"
  admin.password_confirmation = "Password@123"
  admin.save!

  UserRole.find_or_create_by!(user_id: admin.id, role_id: admin_role.id)
  UserRole.find_or_create_by!(user_id: admin.id, role_id: consultant_role.id)

  # AI prompt + binding for form requests
  prompt = AiPrompt.find_or_create_by!(name: "Initial Intake Summary", target_type: "form_request", version: 1) do |ap|
    ap.prompt_template = "Summarize this intake data for clinician review: {{form_data}}"
    ap.active = true
    ap.metadata = { "team" => "clinical" }
  end

  binding = AiPromptBinding.find_or_create_by!(ai_prompt_id: prompt.id, target_type: "form_request", output_key: "intake_summary") do |b|
    b.input_paths = ["form_data", "patient.email", "patient.status"]
    b.output_schema = {
      "json_keys" => ["summary", "risk_flags", "next_steps"],
      "create_note" => true,
      "note_type" => "summary"
    }
    b.priority = 10
    b.active = true
  end

  puts({
    admin: {
      email: admin.email,
      password: "Password@123",
      user_id: admin.id
    },
    medications: med_records.transform_values { |m| { id: m.id, slug: m.slug, name: m.name } },
    pharmacies: pharmacy_records.transform_values { |p| { id: p.id, name: p.name, provider: p.metadata["provider"] } },
    packages: package_records.transform_values { |p| { id: p.id, name: p.name, price_cents: p.base_price_cents, pharmacy_id: p.pharmacy_id } },
    discount: { code: discount.code, id: discount.id },
    ai: { prompt_id: prompt.id, binding_id: binding.id }
  }.to_json)
end
