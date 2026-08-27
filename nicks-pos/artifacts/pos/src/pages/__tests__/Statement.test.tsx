import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Customer, Ticket } from '@workspace/api-client-react';
import Statement from '../Statement';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const customers: Customer[] = [
  {
    id: 1,
    acctNo: '1001',
    firstName: 'Alex',
    lastName: 'Runner',
    phone: '555-0101',
    type: 'Regular',
    revenue: 125,
    address: '1 Main Street',
    city: 'Toronto',
    province: 'ON',
    postalCode: 'M1M 1M1',
  },
  {
    id: 2,
    acctNo: '1002',
    firstName: 'Morgan',
    lastName: 'Sole',
    phone: '555-0102',
    type: 'Regular',
    revenue: 80,
  },
  {
    id: 3,
    acctNo: '1003',
    firstName: 'Taylor',
    lastName: 'Stitch',
    phone: '555-0103',
    type: 'Regular',
    revenue: 50,
  },
];

const tickets: Ticket[] = [
  {
    id: 11,
    ticketNo: 'T-1001',
    customerId: 1,
    status: 'ready',
    pieces: 1,
    subtotal: 125,
    discount: 0,
    tax: 0,
    total: 125,
    paid: 25,
    balance: 100,
    createdAt: '2026-08-03T12:00:00.000Z',
    updatedAt: '2026-08-03T12:00:00.000Z',
    items: [
      {
        id: 111,
        ticketId: 11,
        serviceCode: 'HEEL',
        description: 'Heel repair',
        price: 125,
      },
    ],
  },
  {
    id: 12,
    ticketNo: 'T-1002',
    customerId: 2,
    status: 'closed',
    pieces: 1,
    subtotal: 80,
    discount: 0,
    tax: 0,
    total: 80,
    paid: 80,
    balance: 0,
    createdAt: '2026-08-19T12:00:00.000Z',
    updatedAt: '2026-08-19T12:00:00.000Z',
  },
  {
    id: 13,
    ticketNo: 'T-1003',
    customerId: 1,
    status: 'closed',
    pieces: 1,
    subtotal: 30,
    discount: 0,
    tax: 0,
    total: 30,
    paid: 10,
    balance: 20,
    createdAt: '2026-08-03T15:00:00.000Z',
    updatedAt: '2026-08-03T15:00:00.000Z',
  },
  {
    id: 14,
    ticketNo: 'T-1004',
    customerId: 3,
    status: 'ready',
    pieces: 1,
    subtotal: 50,
    discount: 0,
    tax: 0,
    total: 50,
    paid: 0,
    balance: 50,
    createdAt: '2026-08-19T15:00:00.000Z',
    updatedAt: '2026-08-19T15:00:00.000Z',
  },
];

// Captured setQueryData calls
const setQueryDataMock = vi.fn();

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    setQueryData: setQueryDataMock,
  }),
}));

// Track the upsert onSuccess so we can trigger it in tests
let capturedUpsertOnSuccess: ((result: unknown) => void) | null = null;

vi.mock('@workspace/api-client-react', () => ({
  useListCustomers: () => ({ data: customers }),
  useListTickets: () => ({ data: tickets, isFetching: false }),
  useGetBusinessSettings: () => ({ data: null }),
  useUpsertBusinessSettings: () => ({
    mutate: vi.fn((_args: unknown, callbacks: { onSuccess?: (r: unknown) => void; onError?: () => void }) => {
      capturedUpsertOnSuccess = callbacks?.onSuccess ?? null;
    }),
    isPending: false,
  }),
  getGetBusinessSettingsQueryKey: () => ['settings', 'business'],
  getListTicketsQueryKey: () => ['tickets'],
  useCreatePayment: () => ({ mutate: vi.fn(), isPending: false }),
}));

function buttonWithText(container: HTMLElement, text: string) {
  const button = [...container.querySelectorAll('button')].find(
    candidate =>
      candidate.textContent?.replace(/\s+/g, ' ').includes(text) ||
      candidate.getAttribute('aria-label') === text,
  );
  if (!button) throw new Error(`Could not find button "${text}"`);
  return button as HTMLButtonElement;
}

function click(element: Element) {
  act(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

function setInputValue(input: HTMLInputElement, value: string) {
  act(() => {
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set;
    if (!setValue) throw new Error('Input value setter is not available');
    setValue.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function expectPreviewTotals(
  preview: HTMLElement,
  expected: { tickets: string; charges: string; paid: string; balance: string },
) {
  const ticketsLabel = [...preview.querySelectorAll('div')].find(
    element => element.textContent === 'Tickets',
  );
  const totals = ticketsLabel?.parentElement?.parentElement;
  expect(totals?.textContent).toContain(`Tickets${expected.tickets}`);
  expect(totals?.textContent).toContain(`Charges${expected.charges}`);
  expect(totals?.textContent).toContain(`Paid${expected.paid}`);
  expect(totals?.textContent).toContain(`Balance Due${expected.balance}`);
}

describe('Finance Charge and Auto Batch Payment buttons', () => {
  let root: Root;
  let mount: HTMLDivElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    mount = document.createElement('div');
    document.body.appendChild(mount);
    root = createRoot(mount);
    act(() => { root.render(<Statement />); });
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = '';
  });

  it('clicking Finance Charge opens a 1.5% apply confirmation', () => {
    click(buttonWithText(mount, 'Finance Charge'));
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toMatch(/1\.5%/);
    expect(dialog!.textContent).toContain('Apply');
    click(buttonWithText(dialog!, 'Apply'));
    expect(dialog!.textContent).toMatch(/Finance charge applied|No overdue/);
  });

  it('clicking Auto Batch Payment opens a collection confirmation', () => {
    click(buttonWithText(mount, 'Auto Batch Payment'));
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toMatch(/check payment|open-balance/i);
    click(buttonWithText(dialog!, 'Cancel'));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('closes the A/R modal with the ✕ button', () => {
    click(buttonWithText(mount, 'Finance Charge'));
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    const closeBtn = dialog.querySelector('[aria-label="Close"]') as HTMLButtonElement;
    expect(closeBtn).not.toBeNull();
    click(closeBtn);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('modal is hidden from print (has no-print class)', () => {
    click(buttonWithText(mount, 'Auto Batch Payment'));
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.classList.contains('no-print')).toBe(true);
  });
});

describe('Statement print previews', () => {
  let root: Root;
  let mount: HTMLDivElement;
  let printSpy: ReturnType<typeof vi.fn>;
  let originalPrintDescriptor: PropertyDescriptor | undefined;

  beforeEach(() => {
    document.body.innerHTML = '';
    mount = document.createElement('div');
    mount.id = 'root';
    document.body.appendChild(mount);
    root = createRoot(mount);
    printSpy = vi.fn();
    originalPrintDescriptor = Object.getOwnPropertyDescriptor(window, 'print');
    Object.defineProperty(window, 'print', {
      configurable: true,
      value: printSpy,
    });

    act(() => {
      root.render(<Statement />);
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = '';
    document.body.className = '';
    if (originalPrintDescriptor) {
      Object.defineProperty(window, 'print', originalPrintDescriptor);
    } else {
      Reflect.deleteProperty(window, 'print');
    }
  });

  function openPreview(message = 'Thank you for your business.') {
    const lineOne = mount.querySelector(
      'input[placeholder="Line 1"]',
    ) as HTMLInputElement;
    setInputValue(lineOne, message);
    click(buttonWithText(mount, 'View'));

    const preview = document.querySelector(
      '.statement-preview-overlay',
    ) as HTMLElement | null;
    if (!preview) throw new Error('Statement preview did not open');
    return preview;
  }

  function selectCustomer() {
    const row = [...mount.querySelectorAll('tr')].find(row =>
      row.textContent?.includes('Alex Runner'),
    );
    if (!row) throw new Error('Alex Runner customer row was not rendered');
    click(row);
  }

  it.each([
    ['Individual', '1'],
    ['Balance Due', '2'],
    ['All Customers', '3'],
    ['Summary', '4'],
  ])(
    'opens the %s preview from its setup screen and prints only the preview document',
    (tabLabel, tabNumber) => {
      if (tabNumber === '1') selectCustomer();
      else click(buttonWithText(mount, tabLabel));

      const preview = openPreview();

      expect(preview.textContent).toContain('Statement Message');
      expect(preview.textContent).toContain('Thank you for your business.');
      expect(preview.textContent).not.toContain('Billing Period');
      expect(preview.textContent).not.toContain('Select Customer');
      expect(preview.textContent).not.toContain('Change Statement');
      expect(document.body.classList.contains('printing-statement')).toBe(true);

      click(buttonWithText(preview, '🖨 Print Statement'));
      expect(printSpy).toHaveBeenCalledTimes(1);
    },
  );

  it('prints individual ticket history and matching totals', () => {
    selectCustomer();
    click(buttonWithText(mount, 'Ticket Details'));
    click(buttonWithText(mount, 'Payment Details'));
    const preview = openPreview('Individual statement message');

    expect(preview.textContent).toContain('Alex Runner');
    expect(preview.textContent).toContain('#T-1001');
    expect(preview.textContent).toContain('Heel repair');
    expect(preview.textContent).toContain('$125.00');
    expect(preview.textContent).toContain('$25.00');
    expect(preview.textContent).toContain('$100.00');
    expect(preview.textContent).toContain('Individual statement message');
    expectPreviewTotals(preview, {
      tickets: '2',
      charges: '$155.00',
      paid: '$35.00',
      balance: '$120.00',
    });
  });

  it('prints only customers with balances on the Balance Due tab', () => {
    click(buttonWithText(mount, 'Balance Due'));
    const preview = openPreview();

    expect(preview.textContent).toContain('Alex Runner');
    expect(preview.textContent).toContain('Taylor Stitch');
    expect(preview.textContent).not.toContain('Morgan Sole');
    expectPreviewTotals(preview, {
      tickets: '3',
      charges: '$205.00',
      paid: '$35.00',
      balance: '$170.00',
    });
  });

  it('prints every customer balance on the All Customers tab', () => {
    click(buttonWithText(mount, 'All Customers'));
    const preview = openPreview();

    expect(preview.textContent).toContain('Alex Runner');
    expect(preview.textContent).toContain('Morgan Sole');
    expect(preview.textContent).toContain('Taylor Stitch');
    expect(preview.textContent).toContain('$155.00');
    expect(preview.textContent).toContain('$80.00');
    expectPreviewTotals(preview, {
      tickets: '4',
      charges: '$285.00',
      paid: '$115.00',
      balance: '$170.00',
    });
  });

  it.each([
    ['Daily', '2026-08-03', '2026-08-19'],
    ['Weekly', '2026-08-02', '2026-08-16'],
    ['Monthly', '2026-08'],
  ])(
    'prints %s Summary grouping with matching aggregate totals',
    (grouping, ...periods) => {
      click(buttonWithText(mount, 'Summary'));
      click(buttonWithText(mount, grouping));
      const preview = openPreview(`${grouping} summary message`);

      for (const period of periods) {
        expect(preview.textContent).toContain(period);
      }
      expectPreviewTotals(preview, {
        tickets: '4',
        charges: '$285.00',
        paid: '$115.00',
        balance: '$170.00',
      });
      expect(preview.textContent).toContain(`${grouping} summary message`);
    },
  );
});

describe('Statement address save — immediate cache update', () => {
  let root: Root;
  let mount: HTMLDivElement;

  beforeEach(() => {
    setQueryDataMock.mockClear();
    capturedUpsertOnSuccess = null;
    document.body.innerHTML = '';
    mount = document.createElement('div');
    document.body.appendChild(mount);
    root = createRoot(mount);
    act(() => { root.render(<Statement />); });
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = '';
  });

  it('sets query cache immediately on successful save without requiring reload', () => {
    // Open the address dialog
    click(buttonWithText(mount, 'Change Statement Address'));
    expect(document.body.textContent).toContain('Statement Address');

    // Fill in a business name
    const businessNameInput = [...document.querySelectorAll('input')].find(
      (el) => {
        const label = el.closest('div')?.querySelector('label');
        return label?.textContent?.includes('Business Name');
      },
    ) as HTMLInputElement | undefined;
    if (businessNameInput) {
      act(() => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        setter?.call(businessNameInput, 'Sole Craft Co.');
        businessNameInput.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }

    // Click Save — this triggers the mutate mock which captures onSuccess
    click(buttonWithText(document.body as HTMLElement, 'Save'));

    // Simulate the server returning the saved settings
    const savedSettings = {
      businessName: 'Sole Craft Co.',
      streetAddress: '42 Cobbler Row',
      city: 'Toronto',
      province: 'ON',
      postalCode: 'M5V 1A1',
      phone: '416-555-0100',
    };
    act(() => {
      capturedUpsertOnSuccess?.(savedSettings);
    });

    // setQueryData should have been called immediately with the saved settings
    expect(setQueryDataMock).toHaveBeenCalledWith(
      ['settings', 'business'],
      savedSettings,
    );

    // The address dialog should have closed
    expect(document.body.textContent).not.toContain('📍 Statement Address');
  });
});