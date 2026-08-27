# NICKS POS — Dual-Track ShoeMax Replica

Shoe repair POS for **Nick’s Shoe Repair** and **Novelty Shoe & Leather Repair** (Toronto). Replicates ShoeMax workflows so staff keep familiar muscle memory.

## Two tracks

| Track | Location | Purpose |
|-------|----------|---------|
| **A — Standalone** | [`nicks-pos/`](./nicks-pos) | Full browser POS + Express API + Postgres (pnpm workspaces) |
| **B — GHL AI Studio** | HighLevel AI Studio + prompts in [`ghl-ai-studio/`](./ghl-ai-studio) | Staff UI inside GHL; CRM via Make/Zapier |

## Quick start (Track A)

Requires Node 22+, pnpm 10+, and Docker (or any PostgreSQL 16 URL).

```bash
cd nicks-pos
pnpm install
bash scripts/dev.sh
```

Open **http://127.0.0.1:24730/**

| Who | PIN |
|-----|-----|
| David Goel (manager) | `2000` |
| Sam | `2000` |
| Kamal | `2000` |

`scripts/dev.sh` starts Docker Postgres on **5433**, applies the Drizzle schema, API on **8080**, Vite on **24730**. Agent notes: [`nicks-pos/AGENTS.md`](./nicks-pos/AGENTS.md).

Track A UI branding is **Best Foot Forward** (navy/lime). Ticket IDs: `NSR-XXXXXX`. Tax: HST 13%. Toronto business day: `America/Toronto`.

## AI Studio (Track B)

1. Open Nick’s HighLevel sub-account → **AI Studio** (enable in Labs if needed).
2. Paste prompts from [`ghl-ai-studio/prompts/`](./ghl-ai-studio/prompts/) in order (see [`ghl-ai-studio/README.md`](./ghl-ai-studio/README.md)).
3. Confirm each screen with a screenshot; check off [`ghl-ai-studio/CHECKLIST.md`](./ghl-ai-studio/CHECKLIST.md).

Handoff history (source docs):

- [`shoe max/MD Para cambiar de chats/NICKS_POS_Handoff_Context.md`](./shoe%20max/MD%20Para%20cambiar%20de%20chats/NICKS_POS_Handoff_Context.md)
- [`shoe max/MD Para cambiar de chats/NICKS_POS_Project_Outline.md`](./shoe%20max/MD%20Para%20cambiar%20de%20chats/NICKS_POS_Project_Outline.md)
- [`shoe max/MD Para cambiar de chats/NICKS_POS_All_Prompts.md`](./shoe%20max/MD%20Para%20cambiar%20de%20chats/NICKS_POS_All_Prompts.md)

## Brand kit (Track B / original Nick’s chrome)

| Token | Hex | Use |
|-------|-----|-----|
| Deep Leather Brown | `#4A2E1E` | Chrome / outer background |
| Cognac Leather | `#B5713C` | Primary / selected |
| Warm Sand | `#E8D9C3` | Panels / secondary |
| Cream White | `#FAF6F0` | Text on dark |
| Charcoal | `#2B2622` | Text on light |

Layout: fixed centered window `max-width: 1280px`.

## Reference assets

Screenshots and print samples live under [`shoe max/`](./shoe%20max). Large video/zips are gitignored.

## License

Private — Nick’s / Novelty internal use.
