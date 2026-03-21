# Telemedicine Admin UI (Next.js)

Separate admin and consultant application for:

- Dashboard overview and queues
- Form requests, follow-ups, orders, invoices, tasks, patients
- Catalog visibility
- Form Builder (`/builder`)

## Run

```bash
cd admin-ui
npm install
npm run dev
```

App runs on `http://127.0.0.1:3001`.

The app proxies API requests through `/api/rails/*` to Rails (`RAILS_API_BASE_URL`, default `http://127.0.0.1:3000`).
