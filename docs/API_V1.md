# API v1 Contract

Base path: `/api/v1`

## Auth headers
- Dashboard APIs: `X-User-Id: <uuid>`
- Patient APIs: `X-Patient-Id: <uuid>`

## Response envelope
```json
{
  "success": true,
  "data": {},
  "meta": {},
  "errors": []
}
```

## Dashboard (`/api/v1/dashboard`)
- `GET /patients`
- `GET /patients/:id`
- `GET /form_requests`
- `GET /form_requests/:id`
- `PATCH /form_requests/:id`
- `GET /orders`
- `GET /orders/:id`
- `POST /orders`
- `GET /tasks`
- `POST /tasks`
- `PATCH /tasks/:id`
- `GET /catalog`

### Create order example
```json
{
  "order": {
    "patient_id": "uuid",
    "pharmacy_id": "uuid",
    "currency": "usd",
    "subtotal_cents": 30000,
    "total_cents": 28500,
    "items": [
      {
        "item_type": "package",
        "is_primary": true,
        "title_snapshot": "GLP-1 Core Plan",
        "quantity": 1,
        "unit_price_cents": 25000,
        "total_cents": 25000
      },
      {
        "item_type": "addon",
        "is_primary": false,
        "title_snapshot": "Nausea Support Kit",
        "quantity": 1,
        "unit_price_cents": 5000,
        "total_cents": 3500
      }
    ]
  }
}
```

## Patient (`/api/v1/patient`)
- `GET/PATCH /profile`
- `GET/POST /addresses`
- `PATCH /addresses/:id`
- `PATCH /addresses/:id/set_primary`
- `DELETE /addresses/:id`
- `GET/POST /form_requests`
- `GET /form_requests/:id`
- `GET/POST /follow_up_forms`
- `GET /orders`
- `GET /orders/:id`
- `GET /subscriptions`
- `GET /subscriptions/:id`
- `GET/POST /weights`

## Portfolio (`/api/v1/portfolio`)
- `GET /catalog`
- `GET /availability/:medication_slug/:state_code`
- `POST /intake_submissions`

## Third-party (`/api/v1/third_party`)
- `GET /health`
