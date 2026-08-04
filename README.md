# NICKS POS — Dual-Track ShoeMax Replica

Shoe repair POS for **Nick’s Shoe Repair** and **Novelty Shoe & Leather Repair** (Toronto). Replicates ShoeMax workflows with Nick’s brand kit so staff keep familiar muscle memory.

## Two tracks

| Track | Location | Purpose |
|-------|----------|---------|
| **A — Standalone** | [`nicks-pos/`](./nicks-pos) | Full React POS (local-first → API → multi-store / UPS) |
| **B — GHL AI Studio** | HighLevel AI Studio + prompts in [`ghl-ai-studio/`](./ghl-ai-studio) | Staff UI inside GHL; CRM via Make/Zapier |

## Quick start (Track A)

```bash
cd nicks-pos
npm install
npm run dev
```

Default staff (PIN for all demo users): `2000`

## AI Studio (Track B)

1. Open Nick’s HighLevel sub-account → **AI Studio** (enable in Labs if needed).
2. Paste prompts from [`ghl-ai-studio/prompts/`](./ghl-ai-studio/prompts/) in order (see [`ghl-ai-studio/README.md`](./ghl-ai-studio/README.md)).
3. Confirm each screen with a screenshot; check off [`ghl-ai-studio/CHECKLIST.md`](./ghl-ai-studio/CHECKLIST.md).

Handoff history (source docs):

- [`shoe max/MD Para cambiar de chats/NICKS_POS_Handoff_Context.md`](./shoe%20max/MD%20Para%20cambiar%20de%20chats/NICKS_POS_Handoff_Context.md)
- [`shoe max/MD Para cambiar de chats/NICKS_POS_Project_Outline.md`](./shoe%20max/MD%20Para%20cambiar%20de%20chats/NICKS_POS_Project_Outline.md)
- [`shoe max/MD Para cambiar de chats/NICKS_POS_All_Prompts.md`](./shoe%20max/MD%20Para%20cambiar%20de%20chats/NICKS_POS_All_Prompts.md)

## Brand kit

| Token | Hex | Use |
|-------|-----|-----|
| Deep Leather Brown | `#4A2E1E` | Chrome / outer background |
| Cognac Leather | `#B5713C` | Primary / selected |
| Warm Sand | `#E8D9C3` | Panels / secondary |
| Cream White | `#FAF6F0` | Text on dark |
| Charcoal | `#2B2622` | Text on light |

Layout: fixed centered window `max-width: 1280px`. Ticket IDs: `NSR-XXXXXX`. Tax: HST 13%.

## Reference assets

Screenshots and print samples live under [`shoe max/`](./shoe%20max). Large video/zips are gitignored.

## License

Private — Nick’s / Novelty internal use.
