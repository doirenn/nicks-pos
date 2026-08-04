# Prompt: Edit Ticket

Apply the NICKS POS brand kit and fixed 1280px centered window pattern (see BRAND_KIT.md). Do not break other screens.

Build the EDIT TICKET screen reachable from Drop & Pickup when a ticket is selected. Prefill from the currently selected open ticket (mock data OK).

LAYOUT:
- Top bar: NICKS POS + User role + HOME
- Header: "EDIT TICKET" + ticket number
- Editable fields: Ready Date, Technician, Notes/Memo
- Items table: Category (R/A/S/D), Qty, Item description, Price — allow editing price and qty; Add Item / Remove Item buttons
- Financial summary recalculates Subtotal / HST 13% / Total
- Buttons: SAVE, VOID (confirm modal), PRINT TICKET, CLOSE (back to Drop & Pickup)

FUNCTIONALITY:
- Save updates the in-memory ticket used by Drop & Pickup and Ticket Search
- Void sets status to voided and returns to Drop & Pickup
- Show screenshot when done
