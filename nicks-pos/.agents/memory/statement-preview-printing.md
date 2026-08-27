---
name: Statement preview printing
description: Constraints that keep statement periods and printed previews accurate.
---

Statement dates use UTC consistently for default date inputs, ticket-range filtering, on-screen dates, and daily/weekly/monthly aggregation. The live preview document must render in a portal attached to `document.body` while open.

**Why:** A date-only statement range must not shift at local midnight. The application shell renders a separate print-only copy of each route, so page-local preview state does not exist in that duplicate; a portaled document remains the single source rendered by the browser print dialog.

**How to apply:** Keep any future statement date calculation, display, and server query boundary in the same UTC business timezone. When changing statement printing, preserve the body-level preview and the print-only rule that hides the app root while that preview is open. Until the shell stops mounting routed content twice, browser tests must target the visible copy and API fixtures must tolerate duplicate route effects.