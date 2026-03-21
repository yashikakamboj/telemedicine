# Public Patient UI (Next.js)

This app is the public Telemedicine frontend for patients and intake flows.

## Location

- `/Users/superman/Documents/telemedicine/form-builder-ui`

## What it does

- Patient landing page (`/`)
- Published forms index (`/forms`)
- Public intake flow route per form slug (`/forms/:slug`)
- Preview mode route (`/forms/:slug/preview`)
- Patient login/profile modal in public UI
- Stripe setup-intent based card capture in payment steps

## API Connection

The app uses a local Next.js proxy route:

- `app/api/rails/[...path]/route.ts`

This avoids browser CORS issues by forwarding requests server-side to Rails.

## Environment

Create `.env.local` (optional):

```bash
RAILS_API_BASE_URL=http://127.0.0.1:3000
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxx
```

Default is already `http://127.0.0.1:3000`.
Set `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to enable Stripe Elements card setup.

## Run

```bash
cd /Users/superman/Documents/telemedicine/form-builder-ui
npm install
npm run dev
```

Next.js runs on `http://localhost:8000`.
Rails should run on `http://localhost:3000`.

Primary routes:

- `http://localhost:8000/`
- `http://localhost:8000/forms`
- `http://localhost:8000/forms/<your-published-form-slug>`
- `http://localhost:8000/forms/<your-published-form-slug>/preview`

## Notes

- Admin dashboard and form builder are in a separate app: `/Users/superman/Documents/telemedicine/admin-ui`.
- Public form schemas are managed from admin form builder.
