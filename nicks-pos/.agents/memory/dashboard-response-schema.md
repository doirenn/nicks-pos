---
name: Dashboard response schema
description: Contract between the dashboard route and generated API validation for recent ticket payloads
---

The dashboard API response is validated with the generated Zod schema before it is sent. Any recent-ticket field that is required by that schema must be copied from the database row or explicitly defaulted in the route response, including financial fields and edit metadata.

**Why:** A valid database row can still produce a 500 if the route omits a required response property; this previously left the Home dashboard stuck in loading states.

**How to apply:** When the ticket OpenAPI model changes, compare the generated `recentTickets` object with the dashboard mapper and update both together. Verify `/api/dashboard` after schema changes, not only the page rendering.