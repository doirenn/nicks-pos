import { expect, type Locator, type Page, type Route } from '@playwright/test';

export const manager = {
  id: 1,
  name: 'Alex Manager',
  role: 'Manager',
  pin: '2222',
};

const employee = {
  id: 2,
  name: 'Sam Employee',
  role: 'Employee',
};

export const customer = {
  id: 1,
  acctNo: 'A-1001',
  firstName: 'Jordan',
  lastName: 'Taylor',
  phone: '555-0101',
  email: 'jordan@example.test',
  address: '10 Market Street',
  city: 'Toronto',
  province: 'ON',
  postalCode: 'M5V 1A1',
  type: 'Retail',
  ranking: 'Gold',
  revenue: 845.5,
  storeCredit: 20,
  lastVisit: '2026-08-18',
  initiated: '2024-04-12',
  memo: 'Prefers text updates',
};

const ticketItems = [
  ['R', 'Leather sole replacement', 'Brown', 'Leather', 'Allen Edmonds', 85],
  ['A', 'Heel block repair', 'Black', 'Rubber', 'Vibram', 42],
  ['S', 'Full polish and conditioning', 'Brown', 'Leather', 'Saphir', 24],
  ['R', 'Replace welt stitching', 'Brown', 'Leather', 'Goodyear', 58],
  ['A', 'Install toe taps', 'Silver', 'Metal', 'Lulu', 18],
  ['S', 'Weather protection treatment', 'Clear', 'Liquid', 'Saphir', 15],
].map(([serviceCode, description, color, material, brand, price], index) => ({
  id: index + 1,
  ticketId: 101,
  serviceCode,
  description,
  color,
  material,
  brand,
  price,
}));

export const openTickets = [
  {
    id: 101,
    ticketNo: 'T-1042',
    ticketNumber: '1042',
    customerId: customer.id,
    customerName: 'Jordan Taylor',
    customer,
    status: 'open',
    rackNo: null,
    rackNumber: 'A-12',
    technicianLocation: null,
    readyDate: '2026-08-22',
    pieces: 6,
    subtotal: 242,
    discount: 12,
    tax: 29.9,
    total: 259.9,
    // paid: 0 so this ticket is voidable (void rule: no payment/paid amount)
    paid: 0,
    balance: 259.9,
    notes: null,
    createdAt: '2026-08-18T14:30:00.000Z',
    updatedAt: '2026-08-18T14:30:00.000Z',
    originalStatus: null,
    editedBy: null,
    closedAt: null,
    items: ticketItems,
    editHistory: [],
  },
  {
    id: 102,
    ticketNo: 'T-1043',
    ticketNumber: '1043',
    customerId: customer.id,
    customerName: 'Jordan Taylor',
    customer,
    status: 'open',
    rackNo: 'B-07',
    rackNumber: 'B-07',
    technicianLocation: 'Rack B-07',
    readyDate: '2026-08-23',
    pieces: 1,
    subtotal: 35,
    discount: 0,
    tax: 4.55,
    total: 39.55,
    // paid = total so balance = 0, making this ticket closeable
    paid: 39.55,
    balance: 0,
    notes: null,
    createdAt: '2026-08-18T15:00:00.000Z',
    updatedAt: '2026-08-18T15:00:00.000Z',
    originalStatus: null,
    editedBy: null,
    closedAt: null,
    items: [],
    editHistory: [],
  },
];

const closedTickets = [
  {
    ...openTickets[1],
    id: 103,
    ticketNo: 'T-1030',
    ticketNumber: '1030',
    status: 'closed',
    paid: 39.55,
    balance: 0,
    closedAt: '2026-08-15T18:00:00.000Z',
  },
];

const payments = [
  {
    id: 201,
    ticketId: 101,
    amount: 100,
    type: 'card',
    reference: 'fixture-payment',
    createdAt: '2026-08-18T14:40:00.000Z',
  },
];

// ── Realistic sales items with stock levels ──────────────────────────────────
export const salesItems = [
  {
    id: 1,
    name: 'Heel Rubber — Standard',
    category: 'Supplies',
    price: 3.5,
    stock: 24,
    lowStockThreshold: 5,
  },
  {
    id: 2,
    name: 'Leather Sole Sheet',
    category: 'Supplies',
    price: 12.0,
    stock: 3,
    lowStockThreshold: 5,
  },
  {
    id: 3,
    name: 'Welt Strip — Goodyear',
    category: 'Supplies',
    price: 7.5,
    stock: 11,
    lowStockThreshold: 5,
  },
  {
    id: 4,
    name: 'Saphir Polish — Brown',
    category: 'Retail',
    price: 18.0,
    stock: 0,
    lowStockThreshold: 5,
  },
];

function fulfillJson(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

export type ApiFixtureOptions = {
  /** Start authenticated (default true) */
  authenticated?: boolean;
};

/**
 * installApiFixtures — intercepts all /api/** calls.
 *
 * State is per-call; each test gets its own closure so mutations in one test
 * never bleed into another.
 */
export async function installApiFixtures(
  page: Page,
  options: ApiFixtureOptions = {},
) {
  let authenticated = options.authenticated ?? true;

  // ── Per-test mutable state ──────────────────────────────────────────────────
  // Tickets: copy so PATCH mutations don't affect the shared constant arrays
  const ticketStore = new Map(
    [...openTickets, ...closedTickets].map((t) => [t.id, { ...t }]),
  );

  // Closings: businessDate → record
  const closingStore = new Map<string, Record<string, unknown>>();

  // Business settings
  let businessSettings: Record<string, unknown> = {
    businessName: 'Best Foot Forward',
    streetAddress: '99 Shoe Lane',
    city: 'Toronto',
    province: 'ON',
    postalCode: 'M5V 2B3',
    phone: '416-555-0100',
  };

  // Sales-item stock: id → item copy
  const stockStore = new Map(salesItems.map((i) => [i.id, { ...i }]));

  // ── Route handler ───────────────────────────────────────────────────────────
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const { pathname } = url;
    const method = request.method();

    // ── Auth ──────────────────────────────────────────────────────────────────
    if (pathname === '/api/auth/me') {
      return authenticated
        ? fulfillJson(route, manager)
        : fulfillJson(route, { error: 'Not authenticated' }, 401);
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      authenticated = true;
      return fulfillJson(route, manager);
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      authenticated = false;
      return fulfillJson(route, { ok: true });
    }

    // ── Users ─────────────────────────────────────────────────────────────────
    if (pathname === '/api/users') {
      return fulfillJson(route, [manager, employee]);
    }

    // ── Customers ─────────────────────────────────────────────────────────────
    if (pathname === '/api/customers/recent') {
      return fulfillJson(route, [customer]);
    }

    if (pathname === `/api/customers/${customer.id}`) {
      return fulfillJson(route, customer);
    }

    if (pathname === '/api/customers') {
      const query = url.searchParams.get('q')?.toLowerCase();
      const matches =
        !query ||
        `${customer.firstName} ${customer.lastName} ${customer.phone} ${customer.acctNo}`
          .toLowerCase()
          .includes(query);
      return fulfillJson(route, matches ? [customer] : []);
    }

    // ── Ticket payments ───────────────────────────────────────────────────────
    const paymentsMatch = pathname.match(/^\/api\/tickets\/(\d+)\/payments$/);
    if (paymentsMatch) {
      return fulfillJson(
        route,
        Number(paymentsMatch[1]) === 101 ? payments : [],
      );
    }

    // ── Individual ticket ─────────────────────────────────────────────────────
    const ticketMatch = pathname.match(/^\/api\/tickets\/(\d+)$/);
    if (ticketMatch) {
      const id = Number(ticketMatch[1]);
      const ticket = ticketStore.get(id);
      if (!ticket) return fulfillJson(route, { error: 'Ticket not found' }, 404);

      if (method === 'PATCH') {
        const update = request.postDataJSON() as Record<string, unknown>;
        const updated = { ...ticket, ...update };
        ticketStore.set(id, updated);          // persist mutation in-memory
        return fulfillJson(route, updated);
      }

      return fulfillJson(route, ticket);
    }

    // ── Ticket list ───────────────────────────────────────────────────────────
    if (pathname === '/api/tickets') {
      const status = url.searchParams.get('status');
      const customerId = url.searchParams.get('customerId');
      const ticketNo = url.searchParams.get('ticketNo');

      let all = Array.from(ticketStore.values());

      if (status === 'void') all = all.filter((t) => t.status === 'void');
      else if (status === 'closed') all = all.filter((t) => t.status === 'closed');
      else if (status === 'open') all = all.filter((t) => t.status === 'open');

      if (customerId) all = all.filter((t) => String(t.customerId) === customerId);
      if (ticketNo) all = all.filter((t) => String(t.ticketNo).includes(ticketNo) || String(t.ticketNumber).includes(ticketNo));

      return fulfillJson(route, all);
    }

    // ── Sales summary ─────────────────────────────────────────────────────────
    if (pathname === '/api/reports/sales-summary') {
      return fulfillJson(route, {
        totalRevenue: 299.45,
        totalTickets: 3,
        totalItems: 7,
        avgOrderValue: 99.82,
        byServiceCode: { R: 143, A: 60, S: 39 },
        dailyBreakdown: [],
      });
    }

    // ── Payment journal ───────────────────────────────────────────────────────
    if (pathname === '/api/reports/payment-journal') {
      return fulfillJson(route, [
        {
          id: 301,
          ticketNo: 'T-1042',
          customerName: 'Jordan Taylor',
          ticketId: 101,
          amount: 100,
          method: 'card',
          type: 'card',
          reference: 'fixture-payment',
          createdAt: '2026-08-18T14:40:00.000Z',
        },
      ]);
    }

    // ── Sales items (stock) ───────────────────────────────────────────────────
    if (pathname === '/api/sales-items') {
      return fulfillJson(route, Array.from(stockStore.values()));
    }

    const salesItemPatchMatch = pathname.match(/^\/api\/sales-items\/(\d+)$/);
    if (salesItemPatchMatch && method === 'PATCH') {
      const id = Number(salesItemPatchMatch[1]);
      const item = stockStore.get(id);
      if (!item) return fulfillJson(route, { error: 'Item not found' }, 404);
      const update = request.postDataJSON() as Record<string, unknown>;
      const updated = { ...item, ...update };
      stockStore.set(id, updated);
      return fulfillJson(route, updated);
    }

    // ── Business settings ─────────────────────────────────────────────────────
    if (pathname === '/api/settings/business') {
      if (method === 'GET') {
        return fulfillJson(route, businessSettings);
      }
      if (method === 'PUT') {
        const update = request.postDataJSON() as Record<string, unknown>;
        businessSettings = { ...businessSettings, ...update };
        return fulfillJson(route, businessSettings);
      }
    }

    // ── Day-End Closings ──────────────────────────────────────────────────────
    if (pathname === '/api/closings' && method === 'GET') {
      return fulfillJson(route, Array.from(closingStore.values()));
    }

    if (pathname === '/api/closings' && method === 'POST') {
      const body = request.postDataJSON() as Record<string, unknown>;
      const {
        businessDate,
        managerId,
        managerPin,
        openingBalance,
        billCounts,
        coinCounts,
        countedCheck,
        notes,
      } = body as {
        businessDate: string;
        managerId: number;
        managerPin: string;
        openingBalance: number;
        billCounts: Record<string, number>;
        coinCounts: Record<string, number>;
        countedCheck: number;
        notes: string;
      };

      // Verify manager PIN — manager.pin is '2222'
      if (String(managerId) !== String(manager.id) || managerPin !== manager.pin) {
        return fulfillJson(
          route,
          { error: 'Incorrect manager PIN or selected user is not a manager.' },
          403,
        );
      }

      if (closingStore.has(businessDate)) {
        return fulfillJson(
          route,
          { error: 'A closing record already exists for today.' },
          409,
        );
      }

      // Server derives countedCash, expectedCash, cashVariance
      const BILL_VALUES: Record<string, number> = { '100': 100, '50': 50, '20': 20, '10': 10, '5': 5, '2': 2, '1': 1 };
      const COIN_VALUES: Record<string, number> = { '0.25': 0.25, '0.10': 0.10, '0.05': 0.05, '0.01': 0.01 };
      let countedCash = 0;
      for (const [d, c] of Object.entries(billCounts ?? {})) countedCash += (BILL_VALUES[d] ?? 0) * (c ?? 0);
      for (const [d, c] of Object.entries(coinCounts ?? {})) countedCash += (COIN_VALUES[d] ?? 0) * (c ?? 0);
      countedCash = Math.round(countedCash * 100) / 100;
      // For fixture: assume 0 cash sales
      const expectedCash = Math.round(((openingBalance ?? 0) + 0) * 100) / 100;
      const cashVariance = Math.round((countedCash - expectedCash) * 100) / 100;

      const record = {
        id: 1001,
        businessDate,
        managerId,
        openingBalance: openingBalance ?? 0,
        billCounts: billCounts ?? {},
        coinCounts: coinCounts ?? {},
        countedCash,
        countedCheck: countedCheck ?? 0,
        expectedCash,
        cashVariance,
        notes: notes ?? '',
        clerkId: 2,
        managerName: manager.name,
        clerkName: 'Sam Employee',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      closingStore.set(businessDate, record);
      return fulfillJson(route, record, 201);
    }

    const closingDateMatch = pathname.match(/^\/api\/closings\/(\d{4}-\d{2}-\d{2})$/);
    if (closingDateMatch) {
      const date = closingDateMatch[1];
      const record = closingStore.get(date);
      if (!record) return fulfillJson(route, { error: 'Not found' }, 404);
      return fulfillJson(route, record);
    }

    // ── Fallback ──────────────────────────────────────────────────────────────
    return fulfillJson(route, { error: `Unhandled fixture route: ${pathname}` }, 404);
  });
}

// ── Layout / reachability helpers ─────────────────────────────────────────────

export async function expectNoDocumentOverflow(page: Page) {
  const result = await page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth;
    const scrollWidth = Math.max(
      document.documentElement.scrollWidth,
      document.body?.scrollWidth ?? 0,
    );
    const offenders = Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && (rect.left < -1 || rect.right > viewportWidth + 1);
      })
      .slice(0, 5)
      .map((element) => ({
        tag: element.tagName.toLowerCase(),
        text: element.textContent?.trim().slice(0, 60) ?? '',
        className: element.className?.toString().slice(0, 100) ?? '',
      }));

    return { viewportWidth, scrollWidth, offenders };
  });

  expect(
    result.scrollWidth,
    `Document is ${result.scrollWidth - result.viewportWidth}px wider than the viewport. Offenders: ${JSON.stringify(result.offenders)}`,
  ).toBeLessThanOrEqual(result.viewportWidth + 1);
}

export async function expectReachable(
  page: Page,
  locator: Locator,
  options: { enabled?: boolean } = {},
) {
  await locator.scrollIntoViewIfNeeded();
  await expect(locator).toBeVisible();
  if (options.enabled !== false) await expect(locator).toBeEnabled();

  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box, 'Expected the critical control to have a visible bounding box').not.toBeNull();
  expect(viewport, 'Expected the project to define a viewport').not.toBeNull();

  if (!box || !viewport) return;
  expect(box.x + box.width).toBeGreaterThan(0);
  expect(box.x).toBeLessThan(viewport.width);
  expect(box.y + box.height).toBeGreaterThan(0);
  expect(box.y).toBeLessThan(viewport.height);
}
