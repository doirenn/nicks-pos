# Best Foot Forward POS

Browser point-of-sale for **Nick's Shoe Repair** (Toronto): tickets, payments, racking, day-end, statements, supplies, and related counter tools.

AI agents: read **[AGENTS.md](./AGENTS.md)** first, then run `bash scripts/dev.sh`.

## Requirements

- Node.js 22+
- [pnpm](https://pnpm.io/) 10+
- Docker (for the default local Postgres) **or** any PostgreSQL 16 URL

## Quick start

```bash
pnpm install
bash scripts/dev.sh
```

Then open **http://127.0.0.1:24730/**

| Who | PIN |
|-----|-----|
| David Goel (manager) | `2000` |
| Sam | `2000` |
| Kamal | `2000` |

`scripts/dev.sh` will:

1. Start a Docker Postgres named `point-sale-pg` on port **5433**
2. Apply the Drizzle schema (`pnpm --filter @workspace/db run push`)
3. Start the API on **8080** (seeds those three users)
4. Start Vite on **24730**, proxying `/api` to the API

Stop with Ctrl+C. The Postgres container stays running for the next boot.

## Manual start (two terminals)

```bash
# Terminal A — API
export DATABASE_URL=postgresql://pos:pos@127.0.0.1:5433/pos
export SESSION_SECRET=dev-session-secret-change-me
export PORT=8080
export NODE_ENV=development
pnpm --filter @workspace/api-server run dev
```

```bash
# Terminal B — POS  (`PORT` and `BASE_PATH` are required by Vite)
export PORT=24730
export BASE_PATH=/
export API_PROXY_TARGET=http://127.0.0.1:8080
pnpm --filter @workspace/pos run dev
```

Health check: `curl -s http://127.0.0.1:8080/api/healthz`

## Repo map

```
artifacts/pos          React POS UI
artifacts/api-server   Express API
lib/db                 Drizzle schema + Postgres client
lib/api-spec           OpenAPI 3.1
lib/api-zod            Generated Zod
lib/api-client-react   Generated React Query hooks
```

## Scripts

| Command | What it does |
|---------|----------------|
| `pnpm --filter @workspace/pos run test` | POS Vitest |
| `pnpm --filter @workspace/pos run typecheck` | POS `tsc` |
| `pnpm --filter @workspace/api-server run test` | API money tests |
| `pnpm --filter @workspace/db run push` | Push schema to `DATABASE_URL` |

## Notes for production

This tree is a shop POS, not a multi-tenant SaaS. Set a real `SESSION_SECRET`, use a managed Postgres, and do not expose the API without TLS and network controls. Utility tiles that talk to cash drawers / OS settings are intentionally limited in the browser.
