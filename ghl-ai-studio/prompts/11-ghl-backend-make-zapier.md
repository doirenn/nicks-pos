# Prompt: Prepare GHL webhook hooks (front-end)

Do not put Private Integration Tokens in browser code.

Add a small integration layer:

1. Config screen under Setup: Webhook Base URL (Make/Zapier), Location label (Nick's / Novelty), Enable Sync toggle
2. On SAVE CUSTOMER: POST JSON to `{base}/customer` with { accountNo, firstName, lastName, phone, email, address, city, province, postalCode, membershipTier, membershipId }
3. On REGISTER ORDER: POST JSON to `{base}/ticket` with { ticketNo, customerPhone, dropDate, readyDate, lines[], subtotal, tax, total, store }
4. On PICKUP: POST `{base}/ticket-status` with { ticketNo, status: "picked_up", paidAmount }
5. Show toast success/fail; keep local save even if webhook fails
6. Never call api.gohighlevel.com directly from the browser

Document the expected Make/Zapier mapping in an on-screen "Integration help" modal (see backend/MAKE_ZAPIER.md in the repo).

Show screenshot of Setup integration fields + a successful mock webhook (console or status banner).
