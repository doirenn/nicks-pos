---
name: POS financial consistency
description: Durable rules for payment lifecycle, terminal tickets, and day-end cash calculations.
---

Treat payment rows as the authoritative paid total. Serialize payment additions and removals on the owning ticket, and do not let payment removal bypass the manager-controlled reopening of a closed ticket.

**Why:** Concurrent writes and direct payment removal can otherwise create duplicate payments, stale balances, or silently reopen settled tickets.

**How to apply:** Any new payment mutation must use the same ticket-level serialization and recompute paid/balance from payment rows. Closed tickets must go through the explicit manager reopen path before financial changes.

Use `America/Toronto` as the business timezone for date-only financial reporting and closing. Day boundaries must be DST-safe, and the closing preview and persisted calculation must include the same ticket and retail cash sources with the same payment-method classification.

**Why:** Fixed UTC offsets and separate retail/ticket reporting produced false shortages and preview-versus-persistence mismatches.

**How to apply:** When adding a new sales source or payment label, update both reporting and closing calculations together and retain start-inclusive/end-exclusive Toronto calendar-day boundaries.