# Prompt: Fix New Customer panel refresh

Do not redesign screens. Bugfix only.

BUG: After saving New Customer (or Edit Customer), the Drop & Pickup customer information panel still shows placeholder / previous customer instead of the saved data.

FIX:
- Ensure save writes into the shared customer store/state used by Drop & Pickup
- After save, set selectedCustomerId to the new/edited customer and navigate back
- Customer panel must bind to selected customer fields (Acct No, Name, Address, Phone, Memo, membership)
- Verify by: create customer → land on Drop & Pickup → panel shows new name/phone
- Show screenshot of Drop & Pickup after save
