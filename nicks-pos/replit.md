# Best Foot Forward POS

A browser-based shoe repair Point of Sale system for Nick's Shoe Repair / Novelty Shoe & Leather Repair in Toronto. Staff: Sam and Kamal (employees), David Goel (manager/owner). Built by Marian.

## Run & Operate

- `pnpm --filter @workspace/pos run dev` — POS frontend (preview at `/`)
- `pnpm --filter @workspace/api-server run dev` — API server (port 8080)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Wouter routing, Tailwind CSS v4
- State: React Context (currentUser only — all data from API)
- API: Express 5 + Pino, PostgreSQL + Drizzle ORM
- Code generation: Orval (OpenAPI → Zod validators + React Query hooks)

## Where things live

- `artifacts/pos/src/` — POS frontend
- `artifacts/pos/src/pages/` — route pages (Login, Home, Pos, NewOrder, NewCustomer, TicketSearch, Racking, Operations, SalesItem, Schedule, Message, Management, Reports, ManagerSearch, Utility, Statement, Staff)
- `artifacts/pos/src/components/` — shared components (AppShell, CenteredModal, NumericKeypad, ResultsTable, DateInput)
- `artifacts/pos/src/store/` — React Context (currentUser / setCurrentUser only)
- `artifacts/pos/src/lib/` — utilities (code128.ts barcode encoder)
- `artifacts/api-server/src/routes/` — backend route handlers
- `lib/api-spec/openapi.yaml` — canonical OpenAPI 3.1 spec
- `lib/api-zod/src/generated/api.ts` — Orval-generated Zod validators (patched: `zod.int()` → `zod.number()`)
- `lib/api-client-react/src/generated/api.ts` — Orval-generated React Query hooks

## Design System — BFF (Best Foot Forward) — CANONICAL, DO NOT REVERT

The UI follows a **modern tablet POS** style. The old retro leather-brown theme is retired.

### Visual language
- **Background**: full-viewport gradient `#C5E84B` (lime-yellow) → `#7B8FA1` (steel-blue), `135deg`
- **App container / nav bar**: dark navy `#1C1F2E` (`bff-nav`)
- **Content area**: white `#FFFFFF` cards on off-white `#F5F7FA` surface
- **Sidebar / accent panels**: soft lavender `#F0EDFF` (`bff-sidebar`)
- **Primary accent**: lime-yellow `#C5E84B` (`bff-accent`) for active tabs and key CTAs
- **Typography**: DM Sans, weights 400 / 500 / 600 / 700 — clean, legible
- **Corners**: `rounded-xl` / `rounded-2xl` throughout — no sharp edges
- **Shadows**: subtle `shadow-sm` / `shadow-md` — flat + soft depth, no heavy drop shadows

### CSS token names (in `artifacts/pos/src/index.css`)
- `bff-nav` — dark navy `#1C1F2E`
- `bff-surface` — off-white `#F5F7FA`
- `bff-surface-2` — light gray `#ECEEF2`
- `bff-accent` — lime-yellow `#C5E84B`
- `bff-accent-dark` — deeper lime `#A8C93D`
- `bff-sidebar` — lavender `#F0EDFF`
- `bff-text` — near-black `#1A1D2E`
- `bff-muted` — gray `#6B7280`
- `bff-border` — light gray `#E5E7EB`
- `bff-danger` — red `#EF4444`

### Utility classes (all defined in `index.css`)
- `btn-primary` — dark navy fill, white text, rounded-xl
- `btn-accent` — lime-yellow fill, navy text, rounded-xl
- `btn-secondary` — white fill, bordered, rounded-xl
- `btn-danger` — red fill, white text, rounded-xl
- `card` — white bg, rounded-2xl, shadow-sm
- `pill-tab` — nav pill (outline → lime-yellow when active)
- `section-header` — uppercase, bold, muted label
- `badge-success / badge-warning / badge-info / badge-muted` — status pills

### Nav structure (AppShell)
Top bar: **Best Foot Forward** logo (👟) + dark navy pill tabs: HOME · CUSTOMERS · TICKETS · SCHEDULE · MANAGEMENT. User avatar / logout top-right.

### DO NOT use any of the following (retired):
- `btn-beveled`, `pos-brown`, `pos-cognac`, `pos-sand`, `pos-cream`
- Deep Leather Brown `#4A2E1E`, Cognac `#B5713C`, Warm Sand `#E8D9C3`
- Playfair Display or Poppins fonts
- ALL CAPS button labels (use sentence/title case)
- Beveled 3D button style

## Codegen workflow

After editing `lib/api-spec/openapi.yaml`:
1. `pnpm --filter @workspace/api-spec run codegen` (runs Orval)
2. `sed -i 's/zod\.int()/zod.number()/g' lib/api-zod/src/generated/api.ts` (patch Zod v3)
3. Add `// @ts-nocheck` to top of both generated files if typecheck fails on implicit `any`
4. `pnpm -w run typecheck:libs` — confirm clean

## Constants

- Tax: 13% HST (Ontario)
- Ticket format: NSR-XXXXXX (6-digit zero-padded)
- Service codes: R=Repair, A=Alteration, S=Shine, D=Cleaning
- PIN for all initial users: 2000
- Restricted tiles: Management > Supplies; Utility > Language
- Sensitive/no-op: Purge, Change Server, Reset Encryption, Backup, Finance Charge, Auto Batch Payment

## Architecture decisions

- **Top nav renders ONCE** in `AppShell` — never inside individual page components.
- **Code128 barcode is self-contained** — no CDN/JsBarcode (unreliable in this environment).
- **Service code D = Cleaning** (confirmed for David's installation — not C as in ArbelSoft manual).
- **`@tanstack/react-query` is a peerDependency** in `lib/api-client-react` — keeps a single instance; `QueryClientProvider` lives in `artifacts/pos/src/App.tsx`.
- **Generated files are `// @ts-nocheck`** — Orval v8 emits patterns that fail strict TS; suppressing is correct for auto-generated code.
- **All data from real API** — the store holds `currentUser` only; no mock data remains.

## User Preferences

- Cleaning code is D (not C) — confirmed for this shop.
- Assembly is out of scope (hardware-dependent).
- Always maintain the BFF design system — no one-off colour overrides.
- One clear fix/feature per prompt; confirm with screenshots before moving on.
