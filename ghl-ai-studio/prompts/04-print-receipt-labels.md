# Prompt: Print Receipt + Barcode Labels

Apply brand kit. Do not change New Order layout except adding/linking print actions.

TWO separate printable outputs — never on the same page.

OUTPUT 1 — RECEIPT (customer):
- Shop: NICK'S SHOE REPAIR, 119 Yonge St Unit A, Toronto, ON M5C 1W4, (416) 924-5930
- Ticket NSR-XXXXXX, drop-off date, ready date, customer name/phone, membership shines/recon if any
- Line items with service + price
- Subtotal, HST 13%, Total, Paid, Balance
- Code128 barcode of order number via JsBarcode CDN
- PRINT RECEIPT + copies selector (default 2)

OUTPUT 2 — LABELS (workshop):
- Separate print view; ~2.5in x 1.5in labels
- Per item: IN/OUT dates, NSR number, Code128 same as receipt, black badge letter R/A/S/D, item desc, job note
- Pair of labels per item (left/right shoe); quantity selector
- PRINT ALL LABELS + per-item PRINT

GENERAL:
- window.print() with @media print hiding app chrome
- Reachable after REGISTER ORDER and from ticket history reprint
- Show screenshots of both views
