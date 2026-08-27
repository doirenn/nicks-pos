# Agent notes — Nick's Point of Sale

Shoe-repair POS for Nick's Shoe Repair / Novelty (Toronto). Branding in the UI is **Best Foot Forward**.

Read this file before changing code. Humans should start with `README.md`.

## Stack

- pnpm workspaces, Node 22+, TypeScript
- POS: React 19 + Vite 7 + Wouter + TanStack Query + Tailwind 4 (`artifacts/pos`)
- API: Express 5 + Pino + express-session (`artifacts/api-server`)
- DB: Drizzle ORM + PostgreSQL (`lib/db`)
- Contract: OpenAPI 3.1 (`lib/api-spec/openapi.yaml`) → Orval → `@workspace/api-zod` + `@workspace/api-client-react`

## How to run (do this, do not invent another stack)

From the repo root, after `pnpm install`:

```bash
bash scripts/dev.sh
```

That starts Docker Postgres on **5433**, runs `drizzle-kit push`, API on **8080**, POS on **24730**.

Open `http://127.0.0.1:24730/`. Seeded staff: **David Goel**, **Sam**, **Kamal**. PIN **2000**.

Manual two-terminal equivalent is in `README.md`. Vite **requires** `PORT` and `BASE_PATH`. The API **requires** `PORT`, `DATABASE_URL`, and `SESSION_SECRET`.

## Layout

| Path | Package | Role |
|------|---------|------|
| `artifacts/pos` | `@workspace/pos` | Browser POS |
| `artifacts/api-server` | `@workspace/api-server` | REST API, seeds users on boot |
| `lib/db` | `@workspace/db` | Schema + pool |
| `lib/api-spec` | | Source of truth for HTTP |
| `lib/api-zod` / `lib/api-client-react` | | Generated — do not hand-edit except tiny patches after codegen |
| `artifacts/mockup-sandbox` | | UI sandbox, not production |

## Conventions

- Toronto business day: `America/Toronto` (`artifacts/pos/src/lib/businessTime.ts`). Do not use UTC for closings/statements.
- Payments are authoritative for money; ticket `paid`/`balance` must stay consistent with payment rows.
- Generated React Query hooks need a `queryKey`. Use `q({ enabled })` from `artifacts/pos/src/lib/queryEnabled.ts` — **do not** pass a custom `queryKey` unless it is the generated one.
- Ticket fields in the generated client are `ticketNo`, `customerId`, `pieces`, `total`, `paid`, `balance`.
- Tax is 13% HST. Ticket prefixes are shop-specific (NSR-style).
- Do not implement cash-drawer kick, OS calibration, or encryption-reset as if they were in-browser features. Label hardware tiles honestly.
- Prefer existing page patterns (`CenteredModal`, `TouchInput`, navy/lime BFF tokens). Do not revive the old leather-brown theme (`replit.md`).

## Tests

```bash
pnpm --filter @workspace/pos run test
pnpm --filter @workspace/pos run typecheck
pnpm --filter @workspace/api-server run typecheck
pnpm --filter @workspace/api-server run test
```

POS e2e: Playwright, `pnpm --filter @workspace/pos run test:e2e` (needs `PORT`/`BASE_PATH` per `playwright.config.ts`).

## After OpenAPI edits

Regenerate Orval clients from `lib/api-spec`. If Zod emits `zod.int()`, patch to `zod.number()` as noted in agent memory / `replit.md`.

## Out of scope unless the user asks

Replit-only remotes, `.local`, production hosting, Windows-only utility tiles, Assembly hardware.
