# Prompt: Shared local state across screens

Do not redesign UI. Architecture pass.

Implement a single shared client store (module/context) used by ALL screens:

Entities:
- customers[], tickets[], products[], payments[], schedule[], messages[], pettyCash[], ticketSeq, accountSeq

Rules:
- New Customer / New Order / Quick Drop / Sales / Racking / Pickup all read/write this store
- Ticket numbers: NSR-###### monotonic
- Persist to localStorage (or IndexedDB) so refresh keeps data
- Seed with 2 demo customers + 1 open ticket on first load
- Remove hardcoded per-screen mock arrays that diverge

Afterward, demo flow: create customer → drop order → appear in Ticket Search + Operations WIP + Racking. Show screenshots proving the same ticket number everywhere.
