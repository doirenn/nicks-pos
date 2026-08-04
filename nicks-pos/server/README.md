# NICKS POS API (Phase A4)

Optional local API for multi-store sync and UPS webhooks.

## Planned stack

- Hono or Express on Node
- SQLite via Drizzle (dev) → Postgres (multi-store)
- Same domain models as `src/types.ts`

## Endpoints (contract)

```
POST /auth/login
GET  /customers?q=
POST /customers
GET  /tickets
POST /tickets
PATCH /tickets/:id
POST /tickets/:id/payments
POST /inventory/adjust
POST /po
POST /transfers
POST /shipping/ups/rate
POST /shipping/ups/label
POST /webhooks/ghl   # mirror Track B Make/Zapier payloads
```

Run the React app with IndexedDB until this server is implemented. Keep webhook JSON shapes aligned with [`../ghl-ai-studio/backend/`](../ghl-ai-studio/backend/).
