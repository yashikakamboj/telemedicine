# Telemedicine API (GLP-1 Platform)

Rails 8 backend for a telemedicine workflow focused on GLP-1 programs:

- Portfolio/website intake
- Patient app APIs
- Dashboard/admin APIs
- AI form summarization
- Pricing and discounts
- Stripe billing
- Order creation with multi-item support (primary + upsell)
- Pharmacy dispatch integrations

## Tech Stack

- Ruby `3.3.6`
- Rails `8.1.2`
- PostgreSQL
- Active Job (`:solid_queue` configured in `development.rb`; can switch to `:async` for local testing)
- Stripe, OpenAI, Twilio integrations

## API Namespaces

Base path: `/api/v1`

- `/api/v1/portfolio` (public website/mobile-web entry points)
- `/api/v1/patient` (authenticated patient app)
- `/api/v1/dashboard` (authenticated internal/admin dashboard)
- `/api/v1/third_party` (webhooks + partner-facing endpoints)
- Advanced dynamic form builder APIs are documented in `docs/FORM_BUILDER_API.md`

Current routes can be listed with:

```bash
bundle exec rails routes
```

## Authentication

The app issues bearer tokens from:

- `POST /api/v1/patient/auth/login`
- `POST /api/v1/dashboard/auth/login`

Send token as:

```http
Authorization: Bearer <token>
```

Legacy local fallback headers (`X-Patient-Id`, `X-User-Id`) are intended for development/test only.

Dashboard registration behavior:

- `POST /api/v1/dashboard/auth/register` is only open for bootstrap (first user) by default.
- Set `DASHBOARD_ALLOW_PUBLIC_REGISTER=true` only if you explicitly want public self-registration.

## Core Domain Areas

- **Intake & Clinical**
  - `form_requests` for initial consults
  - `follow_up_forms` for ongoing assessments
  - JSONB form payloads (`form_data`, `derived_data`) for extensible clinical data
- **AI Pipeline**
  - `ai_prompts`, `ai_prompt_bindings`, `ai_runs`, `ai_notes`
  - Prompt bindings resolve JSON paths and persist outputs into `derived_data`
- **Catalog & Availability**
  - `medications`, `packages`, `package_items`
  - State-level medication availability via `medication_state_availabilities`
  - Pharmacy-level availability and mappings
- **Commerce**
  - `orders` + `order_items` (supports primary and upsell line items)
  - `invoices` and partial `refunds`
  - `subscriptions`, renewals, tasks
- **Integrations & Logging**
  - `api_logs`, `email_logs`, `sms_logs`
  - Stripe webhooks and payment intents
  - Pharmacy dispatch adapters with idempotency/retry data

## Local Setup

### 1) Prerequisites

- Ruby `3.3.6` (RVM/rbenv is fine)
- Bundler
- PostgreSQL running locally

### 2) Install dependencies

```bash
cd /Users/superman/Documents/telemedicine
bundle install
```

### 3) Database config

`config/database.yml` currently uses:

- host: `localhost`
- port: `5432`
- username: `admin`
- password: `admin123`
- databases:
  - `telemedicine_development`
  - `telemedicine_test`

### 4) Create and migrate DB

```bash
bundle exec rails db:create
bundle exec rails db:migrate
```

### 5) Development credentials

Edit dev credentials:

```bash
EDITOR="nano" bundle exec rails credentials:edit --environment development
```

Recommended keys:

```yaml
openai:
  api_key: sk-xxxx
  model: gpt-4.1-mini
stripe:
  secret_key: sk_test_xxxx
  webhook_secret: whsec_xxxx
twilio:
  account_sid: ACxxxx
  auth_token: xxxx
  from_phone: +1xxxxxxxxxx
```

If a service reads from `ENV`, export matching env vars too.

### 6) Seed demo catalog + admin data

```bash
bundle exec rails runner script/bootstrap_demo_data.rb
```

This creates demo:

- states
- medications
- pharmacies
- packages + package items (including upsell addon)
- discount
- roles + admin user
- default AI prompt + binding

## Running the App

Start API server:

```bash
bundle exec rails s
```

Health endpoint:

```bash
curl http://127.0.0.1:3000/up
```

## Frontend Apps (Next.js)

Two separate Next.js apps live inside this repo:

1. Public site + live intake flows
- Path: `form-builder-ui/`
- Port: `8000`
- Includes: landing page, public form catalog, live form renderer

2. Admin/Consultant dashboard + form builder
- Path: `admin-ui/`
- Port: `3001`
- Includes: dashboard, operational queues, and form builder

Run them with:

```bash
cd /Users/superman/Documents/telemedicine/form-builder-ui
npm install
npm run dev

cd /Users/superman/Documents/telemedicine/admin-ui
npm install
npm run dev
```

## Background Jobs

`AiPipelineJob` is enqueued when intake forms are submitted.

### Option A: Quick local testing (`:async`)

Set in `config/environments/development.rb`:

```ruby
config.active_job.queue_adapter = :async
```

Then jobs run in-process (no extra worker process).

### Option B: Solid Queue (`:solid_queue`)

Install queue artifacts (once):

```bash
bundle exec rails solid_queue:install
```

Load queue schema:

```bash
bundle exec rails db:migrate
bundle exec rails runner "load Rails.root.join('db/queue_schema.rb')"
```

Start worker:

```bash
bin/jobs start
```

## OpenAI Summarization Smoke Test

Run this to verify AI pipeline end-to-end:

```bash
bundle exec rails runner "
p = Patient.find_or_create_by!(email: 'ai-smoke@example.com') { |x|
  x.phone='4155558888'
  x.password='Password@123'
  x.password_confirmation='Password@123'
  x.status='active'
}

fr = p.form_requests.create!(
  request_type: 'initial',
  status: 'pending',
  submitted_at: Time.current,
  form_data: { weight_lbs: 244, goal: 'lose 40 lbs' }
)

AiPipelineJob.perform_now('FormRequest', fr.id)
fr.reload
run = AiRun.where(target_type: 'FormRequest', target_id: fr.id).order(created_at: :desc).first

puts({form_request_id: fr.id, run_status: run&.status, run_error: run&.error_message}.inspect)
puts(fr.derived_data.inspect)
"
```

Expected:

- `run_status` should be `"completed"`
- `derived_data` should contain generated summary keys from active prompt bindings

## Website Intake Flow (High Level)

1. Patient registers/logs in (or inline auth during intake).
2. Frontend requests Stripe SetupIntent from patient billing API.
3. Frontend confirms setup intent with Stripe.js.
4. Frontend submits intake:
   - selected medication
   - selected package
   - duration
   - upsell items
   - setup intent id
5. Backend creates `form_request` and enqueues `AiPipelineJob`.
6. Consultant/dashboard reviews and approves.
7. Approval generates invoice.
8. Patient pays invoice.
9. Settlement creates subscription + order (+ optional pharmacy dispatch).

## Stripe Webhook

Endpoint:

- `POST /api/v1/third_party/stripe/webhook`

Handled events:

- `payment_intent.succeeded`
- `payment_intent.payment_failed`
- `setup_intent.succeeded`

## API Contract Notes

- Standard response envelope:

```json
{
  "success": true,
  "data": {},
  "meta": {},
  "errors": []
}
```

- Additional API notes live in:
  - `docs/API_V1.md`

## Common Troubleshooting

- **`OPENAI_API_KEY is not set`**
  - Add key in development credentials and/or env.
- **Stripe 401 / key errors**
  - Verify secret key source in app and environment.
- **Solid Queue table missing**
  - Load `db/queue_schema.rb` (see Background Jobs section).
- **No job execution while using `:async`**
  - Ensure the process that enqueued the job stayed alive long enough and check server logs.

## Security Notes

- Never commit `.env*` or Rails key files.
- Rotate any exposed tokens immediately.
- Use least-privilege credentials for third-party services.
