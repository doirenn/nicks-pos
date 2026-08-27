import { expect, test } from '@playwright/test';
import {
  expectNoDocumentOverflow,
  expectReachable,
  installApiFixtures,
} from './fixtures';

// ══════════════════════════════════════════════════════════════════════════════
// EXISTING responsive regression checks (preserved in full)
// ══════════════════════════════════════════════════════════════════════════════

test.describe('responsive POS regression checks', () => {
  test('login keeps staff selection, PIN entry, and footer actions reachable', async ({ page }) => {
    await installApiFixtures(page, { authenticated: false });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Best Foot Forward' })).toBeVisible();
    await expectReachable(page, page.getByRole('button', { name: /Alex Manager/ }));

    await page.getByRole('button', { name: /Alex Manager/ }).click();
    const two = page.getByRole('button', { name: '2', exact: true });
    await two.click();
    await two.click();
    await two.click();
    await two.click();

    await expectReachable(page, page.getByRole('button', { name: '↵', exact: true }));
    await page.getByRole('button', { name: '↵', exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);

    await page.goto('/login');
    await expectReachable(page, page.getByRole('button', { name: /Exit Program/ }));
    await expectNoDocumentOverflow(page);
  });

  test('shell navigation exposes the primary destinations', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/home');

    for (const label of ['HOME', 'CUSTOMERS', 'TICKETS', 'SCHEDULE', 'MANAGEMENT']) {
      const control = page.locator('button:visible').filter({ hasText: label }).first();
      await expectReachable(page, control);
    }

    await page.locator('button:visible').filter({ hasText: 'CUSTOMERS' }).first().click();
    await expect(page).toHaveURL(/\/pos$/);
    await expect(page.getByRole('button', { name: 'Search', exact: true })).toBeVisible();

    await page.locator('button:visible').filter({ hasText: 'MANAGEMENT' }).first().click();
    await expect(page).toHaveURL(/\/management$/);
    await expect(page.getByRole('heading', { name: 'Management Tools' })).toBeVisible();
    await expectNoDocumentOverflow(page);
  });

  test('Customers/POS keeps search and ticket financial actions reachable', async ({ page }, testInfo) => {
    await installApiFixtures(page);
    await page.goto('/pos?customerId=1');

    await expect(page.getByText('Jordan Taylor', { exact: true })).toBeVisible();
    await expectReachable(
      page,
      page.getByRole('button', { name: 'Search', exact: true }),
      { enabled: false },
    );
    await page
      .getByRole('row', { name: /T-1042/ })
      .getByRole('button', { name: 'View Details', exact: true })
      .click();

    await expect(
      page.getByRole('button', { name: '← Hide', exact: true }),
    ).toBeVisible();
    await expectReachable(page, page.getByText('Balance Due:', { exact: true }));
    const payButton = page.getByRole('button', { name: /Pickup \/ Pay/ });
    await expectReachable(page, payButton);

    if (testInfo.project.name === 'phone') {
      const scrolledAncestor = await payButton.evaluate((element) => {
        let parent = element.parentElement;
        while (parent) {
          if (parent.scrollTop > 0) return true;
          parent = parent.parentElement;
        }
        return window.scrollY > 0;
      });
      expect(scrolledAncestor, 'Phone ticket details should scroll to payment actions').toBe(true);
    }

    await expectNoDocumentOverflow(page);
  });

  test('Inventory keeps scanning and session progress reachable', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/inventory');

    await expect(page.getByRole('heading', { name: 'Physical Inventory' })).toBeVisible();
    const ticketInput = page.getByPlaceholder('Ticket number (e.g. 1042)');
    await expectReachable(page, ticketInput);
    await ticketInput.fill('1042');
    await ticketInput.press('Enter');
    await expect(page.getByText('Progress: 1 / 2 scanned')).toBeVisible();
    await expectReachable(page, page.getByRole('button', { name: /Management/ }));
    await expectNoDocumentOverflow(page);
  });

  test('Closing keeps reconciliation and authorization actions reachable', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/closing');

    await expect(page.getByRole('heading', { name: 'Day-End Closing' })).toBeVisible();
    await expect(page.getByText('Cash Reconciliation', { exact: true })).toBeVisible();
    const submit = page.getByRole('button', { name: /Submit Day-End Closing/ });
    await expectReachable(page, submit);
    await submit.click();
    await expect(page.getByText('Manager Authorization', { exact: true })).toBeVisible();
    await expectReachable(page, page.getByRole('button', { name: '↵', exact: true }));
    await expectNoDocumentOverflow(page);
  });

  test('Racking keeps rack assignment controls reachable', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/racking');

    await expect(page.getByRole('heading', { name: /Unracked Tickets/ })).toBeVisible();
    await page.getByText('T-1042', { exact: true }).click();
    const one = page.getByRole('button', { name: '1', exact: true });
    await expectReachable(page, one);
    await one.click();
    await expectReachable(page, page.getByRole('button', { name: 'Assign Rack', exact: true }));
    await expectNoDocumentOverflow(page);
  });

  test('Management keeps the complete tool grid reachable', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/management');

    await expect(page.getByRole('heading', { name: 'Management Tools' })).toBeVisible();
    await expectReachable(page, page.getByRole('button', { name: /Closing/ }));
    await expectReachable(page, page.getByRole('button', { name: /Reports/ }));
    await expectReachable(page, page.getByRole('button', { name: /Utility/ }));
    await expectNoDocumentOverflow(page);
  });

  test('Reports keeps library, filters, and print controls reachable', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/reports');

    await expect(page.getByRole('heading', { name: /Reports Library/ })).toBeVisible();
    await page.getByRole('button', { name: /Sales Reports/ }).click();
    await page.getByRole('button', { name: '📈 Summary', exact: true }).click();
    await expect(page.getByText('● Live', { exact: true })).toBeVisible();
    await expectReachable(page, page.getByRole('button', { name: 'Today', exact: true }));
    await expectReachable(page, page.getByRole('button', { name: /Print/ }));
    await expectNoDocumentOverflow(page);
  });

  test('tablet on-screen keyboard exposes its Enter control', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'tablet', 'Tablet-specific keyboard breakpoint');

    await installApiFixtures(page);
    await page.goto('/pos');
    await page.getByTitle('Open keyboard').click();

    await expect(page.getByText('Customer Search', { exact: true })).toBeVisible();
    await expectReachable(page, page.getByRole('button', { name: 'Enter ↵', exact: true }));
    await expectNoDocumentOverflow(page);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// NEW stateful journey tests — run across all three projects
// ══════════════════════════════════════════════════════════════════════════════

test.describe('POS stateful journey tests', () => {

  // ── (a) POS action feedback / navigation ───────────────────────────────────
  test('(a) POS action feedback — recent customers, unavailable transfer, Operations and Ticket Search navigation', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/pos');

    // "Last 20 Customers" button opens "Recent Customers" CenteredModal
    await page.getByTestId('btn-last-20-customers').click();
    // CenteredModal has a heading with the title text
    await expect(page.getByRole('heading', { name: 'Recent Customers' })).toBeVisible();
    // The fixture returns [customer], so Jordan Taylor should appear
    await expect(page.getByText('Jordan Taylor')).toBeVisible();
    // Close modal via the × button in the CenteredModal header
    await page.getByRole('heading', { name: 'Recent Customers' })
      .locator('..').locator('..')
      .getByRole('button').last().click();

    // Load a customer and view a ticket detail
    await page.goto('/pos?customerId=1');
    await expect(page.getByText('Jordan Taylor', { exact: true })).toBeVisible();
    await page
      .getByRole('row', { name: /T-1042/ })
      .getByRole('button', { name: 'View Details', exact: true })
      .click();
    await expect(page.getByRole('button', { name: '← Hide', exact: true })).toBeVisible();

    // "Ticket Transfer" opens a destination picker
    await page.getByTestId('btn-ticket-transfer').click();
    const transferDialog = page.getByRole('dialog', { name: 'Transfer ticket' });
    await expect(transferDialog).toBeVisible();
    await transferDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(transferDialog).not.toBeVisible();

    // "Operation" button navigates to /operations
    await page.getByTestId('btn-operation').click();
    await expect(page).toHaveURL(/\/operations/);

    // Navigate back to POS and use Ticket History → /ticket-search
    await page.goto('/pos?customerId=1');
    await page.getByTestId('btn-ticket-history').click();
    await expect(page).toHaveURL(/\/ticket-search/);

    await expectNoDocumentOverflow(page);
  });

  // ── (b) Ticket Search — detail, void confirmation, close confirmation ──────
  test('(b) Ticket Search — detail view, void and close confirmations persist UI outcome', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/ticket-search');

    // Use Today's Tickets button (avoids TouchInput readonly constraint)
    await page.getByRole('button', { name: "Today's Tickets", exact: true }).click();

    // Wait for results — fixture returns all open tickets when today=true
    await expect(page.getByRole('cell', { name: 'T-1042' })).toBeVisible();
    // Select the first ticket by clicking its row
    await page.getByRole('row', { name: /T-1042/ }).click();

    // Open Detail View modal
    await page.getByTestId('btn-detail-view').click();
    // TicketDetailModal uses role="dialog" with aria-label="Ticket Detail"
    const detailDialog = page.getByRole('dialog', { name: 'Ticket Detail' });
    await expect(detailDialog).toBeVisible();
    // The modal heading contains "T-1042"
    await expect(detailDialog.getByRole('heading', { name: /T-1042/ })).toBeVisible();
    // Close via the Close button in the modal footer
    await detailDialog.getByRole('button', { name: 'Close' }).click();
    await expect(detailDialog).not.toBeVisible();

    // Void ticket — confirm dialog should appear, then success banner
    await page.getByTestId('btn-void-ticket').click();
    const voidDialog = page.getByRole('dialog', { name: 'Void Ticket?' });
    await expect(voidDialog).toBeVisible();
    // The ticket number appears inside the void dialog body
    await expect(voidDialog.getByText('T-1042', { exact: true })).toBeVisible();
    await voidDialog.getByTestId('btn-confirm-action').click();
    // Success banner: data-testid="ticket-search-success"
    await expect(page.getByTestId('ticket-search-success')).toBeVisible();
    await expect(page.getByTestId('ticket-search-success')).toContainText(/voided/i);

    // Now select T-1043 and close it
    // After void, the list should still show both tickets (fixture returns open tickets)
    await expect(page.getByRole('cell', { name: 'T-1043' })).toBeVisible();
    await page.getByRole('row', { name: /T-1043/ }).click();

    await page.getByTestId('btn-close-ticket').click();
    const closeDialog = page.getByRole('dialog', { name: 'Close Ticket?' });
    await expect(closeDialog).toBeVisible();
    await expect(closeDialog.getByText('T-1043', { exact: true })).toBeVisible();
    await closeDialog.getByTestId('btn-confirm-action').click();
    await expect(page.getByTestId('ticket-search-success')).toBeVisible();
    await expect(page.getByTestId('ticket-search-success')).toContainText(/closed/i);

    await expectNoDocumentOverflow(page);
  });

  // ── (c) Day-End Closing — submit, then reload shows existing closing ────────
  test('(c) Day-End Closing — submit persists, reload shows already-closed screen', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/closing');

    await expect(page.getByRole('heading', { name: 'Day-End Closing' })).toBeVisible();

    // Submit the closing
    const submitBtn = page.getByRole('button', { name: /Submit Day-End Closing/ });
    await expectReachable(page, submitBtn);
    await submitBtn.click();

    // Manager Authorization modal — CenteredModal with title "Manager Authorization"
    const authHeading = page.getByRole('heading', { name: 'Manager Authorization' });
    await expect(authHeading).toBeVisible();

    // With only one manager, the app shows the manager name as a <p> inside the modal
    // Scope to the modal container to avoid strict-mode matches from AppShell
    const authModal = authHeading.locator('../..');
    await expect(authModal.getByRole('paragraph').filter({ hasText: /Alex Manager/ })).toBeVisible();

    // Enter manager PIN 2222 using the NumericKeypad
    const two = page.getByRole('button', { name: '2', exact: true });
    await two.click();
    await two.click();
    await two.click();
    await two.click();

    // Submit PIN via ↵ button
    await page.getByRole('button', { name: '↵', exact: true }).click();

    // Should reach success screen
    await expect(page.getByText('Day-End Closing Complete')).toBeVisible();

    // Navigate away and come back — closing is already in fixture store so 404 returns false
    // The page should detect the existing closing and show it
    await page.goto('/closing');
    await expect(page.getByText(/Already Closed for/)).toBeVisible();

    await expectNoDocumentOverflow(page);
  });

  // ── (d) Statement address save then preview / reload shows saved data ───────
  test('(d) Statement — address save persists, preview and reload reflect saved data', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/statement');

    // Open Change Statement Address modal via the button in the top bar
    await page.getByRole('button', { name: 'Change Statement Address' }).click();

    // Wait for the dialog to appear — it has the text "📍 Statement Address" in the header
    await expect(page.getByText('📍 Statement Address')).toBeVisible();

    // The form fields use <label> elements; find inputs via their label text
    const businessNameInput = page.locator('label').filter({ hasText: 'Business Name' })
      .locator('..').locator('input');
    await businessNameInput.clear();
    await businessNameInput.fill('Sole Craft Co.');

    const streetInput = page.locator('label').filter({ hasText: 'Street Address' })
      .locator('..').locator('input');
    await streetInput.clear();
    await streetInput.fill('42 Cobbler Row');

    // Save — button with text "Save" in the modal footer (exact to avoid "Saving…")
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    // Modal should close (heading "Statement Address" disappears)
    await expect(page.getByText('📍 Statement Address')).not.toBeVisible();

    // The page's react-query cache still has the old settings data until next fetch.
    // After a reload, the GET /api/settings/business returns the updated fixture state.
    await page.reload();

    // The initial fixture now returns the updated business name.
    // Note: After reload, the query refetches and gets the mutated value from fixture store.
    // Open preview to verify the saved data
    await page.getByRole('button', { name: 'View' }).click();
    // StatementPreview overlay has class "statement-preview-overlay"
    await expect(page.locator('.statement-preview-overlay')).toBeVisible();
    // The fixture initially returns "Best Foot Forward" as businessName on first GET.
    // After the PUT, the fixture store has "Sole Craft Co." — reload causes refetch.
    await expect(page.locator('.statement-preview-overlay').getByText('Sole Craft Co.')).toBeVisible();

    // Close preview
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('.statement-preview-overlay')).not.toBeVisible();

    await expectNoDocumentOverflow(page);
  });

  // ── (e) Utility — Open Drawer shows honest unsupported-hardware message ─────
  test('(e) Utility — Open Drawer shows honest unsupported-hardware message', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/utility');

    await expect(page.getByRole('heading', { name: 'Utility' })).toBeVisible();

    // Click "Open Drawer" sidebar button
    await page.getByRole('button', { name: 'Open Drawer' }).click();

    // CenteredModal renders an h2 with the title "Open Cash Drawer"
    await expect(page.getByRole('heading', { name: 'Open Cash Drawer' })).toBeVisible();
    // Check the honest message about hardware — multiple elements may match; use first
    await expect(page.getByText(/Cash drawer control is not available/).first()).toBeVisible();
    await expect(page.getByText(/hardware bridge/).first()).toBeVisible();

    // Close the modal via its Close button
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('heading', { name: 'Open Cash Drawer' })).not.toBeVisible();

    await expectNoDocumentOverflow(page);
  });

  // ── (f) Operations — stock update persists ────────────────────────────────
  test('(f) Operations — stock update persists in the table after save', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/operations');

    // Navigate to Update Stock tab
    await page.getByRole('button', { name: /Update Stock/ }).click();

    // Wait for stock items to load — fixture returns 4 sales items
    const heelRubberRow = page.getByRole('row', { name: /Heel Rubber/ });
    await expect(heelRubberRow).toBeVisible();

    // Verify initial stock (24)
    await expect(heelRubberRow.getByText('24')).toBeVisible();

    // Click the "Update" button for the Heel Rubber row
    await heelRubberRow.getByRole('button', { name: /Update stock for Heel Rubber/ }).click();

    // CenteredModal shows — the item name appears as a <p> in the modal body
    // Use the aria-label input to confirm the modal is open
    const stockInput = page.getByLabel('New stock count');
    await expect(stockInput).toBeVisible();

    // Change stock to 30
    await stockInput.clear();
    await stockInput.fill('30');
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    // Modal should close — the stock input disappears
    await expect(stockInput).not.toBeVisible();

    // Table should now show updated stock 30 — fixture mutated in-memory
    await expect(page.getByRole('row', { name: /Heel Rubber/ }).getByText('30')).toBeVisible();

    // Leather Sole Sheet has stock = 3 (low stock)
    const leatherRow = page.getByRole('row', { name: /Leather Sole Sheet/ });
    await expect(leatherRow).toBeVisible();
    await expect(leatherRow.getByText('3')).toBeVisible();

    // Switch to Low Stock Alerts and confirm Leather Sole Sheet appears
    await page.getByRole('button', { name: /Low Stock Alerts/ }).click();
    await expect(page.getByRole('row', { name: /Leather Sole Sheet/ })).toBeVisible();
    // Saphir Polish has stock = 0, also low
    await expect(page.getByRole('row', { name: /Saphir Polish/ })).toBeVisible();

    await expectNoDocumentOverflow(page);
  });

});

test.describe('completed shop modules', () => {
  test('delivery route lists ready work for sequencing', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/route');
    await expect(page.getByRole('heading', { name: 'Delivery Route' })).toBeVisible();
    await expect(page.getByTestId('btn-print-route')).toBeVisible();
    await expectNoDocumentOverflow(page);
  });

  test('price codes catalogue can add a labour code', async ({ page }) => {
    await installApiFixtures(page);
    await page.goto('/price-codes');
    await expect(page.getByRole('heading', { name: 'Price Codes' })).toBeVisible();
    await page.getByPlaceholder('Code').fill('R-TEST');
    await page.getByPlaceholder('Label').fill('Test labour');
    await page.getByPlaceholder('Price').fill('12');
    await page.getByTestId('btn-add-price-code').click();
    await expect(page.getByText('R-TEST')).toBeVisible();
  });
});

