# Make / Zapier → GoHighLevel

Browser cannot call GHL API (CORS). Use Make or Zapier as proxy.

## Credentials

- Nick’s: Private Integration Token + Location ID (on hand)
- Novelty: still needed

Store tokens only in Make/Zapier / GHL, never in AI Studio front-end.

## Scenarios

### 1. Create/Update Contact

- Trigger: Custom webhook `POST /customer`
- Action: HighLevel → Create/Update Contact
- Map: phone (unique), first/last name, email, address fields
- Custom fields: accountNo, membershipTier, membershipId, shinesRemaining, reconRemaining

### 2. Create Ticket Opportunity

- Trigger: webhook `POST /ticket`
- Action: Create Opportunity in pipeline e.g. **Repair Orders**
- Stage: Dropped Off
- Name: `{ticketNo} — {lastName}`
- Monetary value: total
- Attach contact by phone

### 3. Status → Ready / Picked Up

- Trigger: webhook `POST /ticket-status`
- Action: Update Opportunity stage + optional Workflow for SMS
- SMS templates: “Your shoes are ready for pickup”, “Thanks for visiting Nick’s”

### 4. Decision

- Finish Make and Zapier in parallel for Contact create
- Pick one as production; keep the other as backup
- Repeat all scenarios for Novelty location

## Payload examples

```json
{
  "accountNo": "17652",
  "firstName": "Mark",
  "lastName": "Lehman",
  "phone": "4164669384",
  "email": "",
  "address": "",
  "city": "Toronto",
  "province": "ON",
  "postalCode": "",
  "membershipTier": "none",
  "membershipId": ""
}
```

```json
{
  "ticketNo": "NSR-246010",
  "customerPhone": "4164669384",
  "dropDate": "2026-07-21",
  "readyDate": "2026-07-28",
  "store": "nicks",
  "subtotal": 35,
  "tax": 4.55,
  "total": 39.55,
  "lines": [
    { "category": "D", "description": "Clean & Polish", "qty": 1, "price": 35 }
  ]
}
```
