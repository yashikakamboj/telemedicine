# Form Builder API (Advanced Intake Flows)

This backend supports dynamic, backend-defined forms with:

- Multi-program forms (`weight-loss`, `anti-aging`, `strength-recovery`, etc.)
- Question types: `single_select`, `multi_select`, `autocomplete`, `text`, `number`, `date`, `composite`
- Branching (`next_logic`) with condition expressions
- Conditional fields/questions (`conditional_display.show_if`)
- Dynamic option maps (`conditional_options`)
- Per-answer warnings (`conditional_warnings`)
- Auto-select behavior (`auto_select`, `auto_select_if`)
- Mid-flow auth gate (`type: auth_gate` or `requires_auth: true`)
- Mid-flow payment gate (`type: payment_gate` or `requires_payment: true`)
- Session-based flow runtime with resumable state

## Core concepts

- `intake_form_templates`: builder-managed form definitions (`slug`, `schema`, publish status)
- `intake_form_sessions`: runtime response sessions, gating state, answers, calculations, warnings
- Session access token: required for runtime session reads/writes

Send session token on runtime calls:

- Header: `X-Form-Session-Token: <token>`
- Or query/body param: `session_token`

## Dashboard (builder/admin)

Requires dashboard auth token.

- `GET /api/v1/dashboard/form_builder/forms`
- `POST /api/v1/dashboard/form_builder/forms`
- `GET /api/v1/dashboard/form_builder/forms/:id`
- `PATCH /api/v1/dashboard/form_builder/forms/:id`
- `POST /api/v1/dashboard/form_builder/forms/:id/publish`
- `POST /api/v1/dashboard/form_builder/forms/:id/archive`

### Create form template example

```json
{
  "form": {
    "slug": "weight-loss-v2",
    "name": "Weight Loss Intake",
    "description": "GLP-1 intake flow",
    "schema": {
      "meta": { "product": "Weight Loss", "version": "1.0.0" },
      "screens": [
        { "id": "welcome", "type": "content", "headline": "Welcome", "body": "Let's begin", "next": "goal" },
        {
          "id": "goal",
          "type": "single_select",
          "title": "Your primary goal?",
          "required": true,
          "options": [
            { "value": "fat_loss", "label": "Fat loss" },
            { "value": "energy", "label": "More energy" }
          ],
          "next_logic": [
            { "if": "answer == 'fat_loss'", "go_to": "auth_gate" },
            { "else": "payment_gate" }
          ]
        },
        { "id": "auth_gate", "type": "auth_gate", "requires_auth": true, "next": "payment_gate" },
        { "id": "payment_gate", "type": "payment_gate", "requires_payment": true, "next": "review" },
        { "id": "review", "type": "review", "title": "Review", "next": "complete" },
        { "id": "complete", "type": "terminal", "title": "Submitted" }
      ]
    }
  }
}
```

## Public runtime (portfolio)

- `GET /api/v1/portfolio/forms`
- `GET /api/v1/portfolio/forms/:slug`
- `POST /api/v1/portfolio/forms/:slug/sessions`
- `GET /api/v1/portfolio/form_sessions/:id`
- `POST /api/v1/portfolio/form_sessions/:id/answer`
- `POST /api/v1/portfolio/form_sessions/:id/auth`
- `POST /api/v1/portfolio/form_sessions/:id/payment/setup_intent`
- `POST /api/v1/portfolio/form_sessions/:id/payment/confirm`
- `POST /api/v1/portfolio/form_sessions/:id/complete`

### Session create response highlights

- `session.id`
- `session_token` (must be supplied on future runtime calls)
- `current_screen`
- `flow.blocking_gate` (`auth`, `payment`, or `null`)
- `catalog` (form-assigned medications, packages, and upsell products)

### Submit answer example

`POST /api/v1/portfolio/form_sessions/:id/answer`

```json
{
  "screen_id": "goal",
  "answers": {
    "goal": "fat_loss"
  }
}
```

If a gate is reached, response includes:

```json
{
  "flow": {
    "blocking_gate": "auth",
    "requires_auth": true,
    "requires_payment": false
  }
}
```

### Complete flow

After all screens are completed and required gates are satisfied:

`POST /api/v1/portfolio/form_sessions/:id/complete`

Creates a `form_requests` row using captured answers.

## Condition language

Supported operators in `if` / `show_if` expressions:

- `==`, `!=`, `<`, `>`, `<=`, `>=`
- `contains`
- `in`
- `AND`, `OR`

Examples:

- `answer == 'yes'`
- `calc.age < 18`
- `medical_history contains 'diabetes'`
- `state in ['CA','TX','FL']`
- `calc.age >= 18 AND calc.age <= 75`

## Notes

- Calculation formulas are server-evaluated from `screens[].calculations`.
- `AGE(field)` is supported for date-based branching.
- Eligibility rules (`eligibility_rules`) are evaluated and stored as session `flags`.
- Catalog assignments are configured per form in `settings.catalog_assignments` (`package_ids`, `medication_ids`, `upsell_item_ids`).
- Catalog rendering is strict assignment: empty `package_ids`/`medication_ids` return no options for that form.
- Upsells are filtered by assigned `upsell_item_ids` (or assigned packages when upsell IDs are omitted).
- Session completion enforces gates: auth is required for auth/account flows, and payment is required for payment/account flows or when a package is selected.
