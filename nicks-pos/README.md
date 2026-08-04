# NICKS POS (Track A — Standalone)

React + Vite + Tailwind + Zustand + IndexedDB shoe-repair POS.

## Run

```bash
npm install
npm run dev
```

Login PIN for all demo users: **2000**

## Features

- Login / Home (ShoeMax-style grid, Nick’s brand kit)
- Drop & Pickup, New Customer/Order, Edit Ticket, Pickup Order, Quick Drop
- Print receipt + barcode labels (JsBarcode)
- Ticket Search, Sales Item, Racking (last-digit hint), Operations
- Schedule, Message, Management, Marketing
- Quote Account, Instant Service, Supplies/PO/Transfers, UPS rate demo
- Multi-store toggle (Nick’s / Novelty)
- Local persistence via IndexedDB

## API

See [`server/README.md`](./server/README.md) for the future Hono/SQLite contract.
