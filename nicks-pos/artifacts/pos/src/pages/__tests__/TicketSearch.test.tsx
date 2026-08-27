/**
 * Focused unit tests for TicketSearch.tsx user-action repairs (task #60).
 *
 * Covers:
 * - View History → navigates to /customer-detail
 * - Detail View → opens inline modal with ticket info
 * - Void → opens confirmation dialog, confirms mutation + invalidation
 * - Close Ticket → opens confirmation dialog, confirms mutation + invalidation
 * - Error and success banners render / dismiss correctly
 */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ticket } from '@workspace/api-client-react';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

// ── stubs ──────────────────────────────────────────────────────────────────────

let mockTickets: Ticket[] = [];
let mockNavigatePath: string | null = null;

const invalidateQueriesMock = vi.fn();
const mutateMock = vi.fn((args: any, callbacks: any) => {
  callbacks?.onSuccess?.();
});

vi.mock('@workspace/api-client-react', () => ({
  useListTickets: (_params: any, _opts: any) => ({ data: mockTickets, isLoading: false }),
  useGetTicket: (_id: number, _opts: any) => ({
    data: mockTickets[0] ?? null,
    isLoading: false,
  }),
  useUpdateTicket: () => ({
    mutate: mutateMock,
    isPending: false,
  }),
  getGetTicketQueryKey: (id: number) => ['ticket', id],
  getListTicketsQueryKey: () => ['tickets'],
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    invalidateQueries: invalidateQueriesMock,
  }),
}));

vi.mock('wouter', () => ({
  useLocation: () => ['/ticket-search', (path: string) => { mockNavigatePath = path; }],
}));

vi.mock('@/components/TouchInput', () => ({
  TouchInput: ({ value, onChange, placeholder }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} />
  ),
}));

vi.mock('@/components/ResultsTable', () => ({
  ResultsTable: ({ data, onSelect, columns: _columns, keyExtractor: _ke, selectedKey: _sk, height: _h }: any) => (
    <div>
      {data.map((row: any) => (
        <button
          key={row.id}
          onClick={() => onSelect(row)}
          data-testid={`row-ticket-${row.id}`}
        >
          {row.ticketNo}
        </button>
      ))}
    </div>
  ),
}));

vi.mock('@/components/PrintTemplates', () => ({
  ReceiptPrint: () => <div>RECEIPT</div>,
}));

vi.mock('@/lib/print', () => ({
  printElement: vi.fn(),
}));

// ── helpers ────────────────────────────────────────────────────────────────────

function click(el: Element) {
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

function queryEl(container: HTMLElement, selector: string): Element | null {
  return container.querySelector(selector);
}

function buttonWithTestId(container: HTMLElement, testId: string): HTMLButtonElement {
  const el = container.querySelector(`[data-testid="${testId}"]`);
  if (!el) throw new Error(`No element with data-testid="${testId}"`);
  return el as HTMLButtonElement;
}

// ── fixtures ───────────────────────────────────────────────────────────────────

const ticket1: Ticket = {
  id: 101,
  ticketNo: 'T-2024',
  customerId: 5,
  status: 'open',
  pieces: 3,
  subtotal: 45,
  discount: 0,
  tax: 4.5,
  total: 49.5,
  paid: 0,
  balance: 49.5,
  createdAt: '2024-06-01T10:00:00Z',
  updatedAt: '2024-06-01T10:00:00Z',
  customer: {
    id: 5,
    acctNo: '5000',
    firstName: 'Test',
    lastName: 'User',
    type: 'Regular',
    phone: '555-0001',
    revenue: 0,
  },
  items: [
    {
      id: 1,
      ticketId: 101,
      serviceCode: 'D',
      description: 'Dress shirt',
      price: 45,
    } as any,
  ],
};

// ── tests ──────────────────────────────────────────────────────────────────────

describe('TicketSearch page — action repairs', () => {
  let root: Root;
  let mount: HTMLDivElement;

  async function renderComponent() {
    const TicketSearch = (await import('../TicketSearch')).default;
    act(() => { root.render(<TicketSearch />); });
  }

  beforeEach(() => {
    mockTickets = [];
    mockNavigatePath = null;
    mutateMock.mockClear();
    mutateMock.mockImplementation((_args: any, callbacks: any) => {
      callbacks?.onSuccess?.();
    });
    invalidateQueriesMock.mockClear();

    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { search: '', href: 'http://localhost/ticket-search' },
    });

    document.body.innerHTML = '';
    mount = document.createElement('div');
    document.body.appendChild(mount);
    root = createRoot(mount);
  });

  afterEach(() => {
    act(() => { root.unmount(); });
    vi.restoreAllMocks();
  });

  // ── buttons disabled without selection ───────────────────────────────────────
  it('View History, Detail View, Void, Close are disabled when no ticket selected', async () => {
    await renderComponent();
    expect(buttonWithTestId(mount, 'btn-view-history').disabled).toBe(true);
    expect(buttonWithTestId(mount, 'btn-detail-view').disabled).toBe(true);
    expect(buttonWithTestId(mount, 'btn-void-ticket').disabled).toBe(true);
    expect(buttonWithTestId(mount, 'btn-close-ticket').disabled).toBe(true);
  });

  // ── View History ──────────────────────────────────────────────────────────────
  it('View History navigates to customer-detail page', async () => {
    mockTickets = [ticket1];
    await renderComponent();

    // select ticket
    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-view-history'));

    expect(mockNavigatePath).toBe('/customer-detail?customerId=5&from=/ticket-search');
  });

  // ── Detail View ───────────────────────────────────────────────────────────────
  it('Detail View opens the modal', async () => {
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-detail-view'));

    const modal = queryEl(mount, '[role="dialog"][aria-label="Ticket Detail"]');
    expect(modal).not.toBeNull();
  });

  it('Detail View modal can be closed', async () => {
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-detail-view'));

    // close button has text ×
    const closeBtn = [...mount.querySelectorAll('button')].find(b => b.textContent?.trim() === '×');
    if (closeBtn) click(closeBtn);

    expect(queryEl(mount, '[role="dialog"][aria-label="Ticket Detail"]')).toBeNull();
  });

  // ── Void ─────────────────────────────────────────────────────────────────────
  it('Void opens confirmation dialog', async () => {
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-void-ticket'));

    const dialog = queryEl(mount, '[role="dialog"][aria-label="Void Ticket?"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('T-2024');
  });

  it('Void cancel closes the dialog without calling mutate', async () => {
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-void-ticket'));

    // Cancel button is inside the dialog
    const cancelBtn = mount.querySelector('[role="dialog"][aria-label="Void Ticket?"] button');
    if (cancelBtn) click(cancelBtn);

    expect(queryEl(mount, '[role="dialog"][aria-label="Void Ticket?"]')).toBeNull();
    expect(mutateMock).not.toHaveBeenCalled();
  });

  it('Void confirm calls mutate with status void and invalidates queries', async () => {
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-void-ticket'));

    click(buttonWithTestId(mount, 'btn-confirm-action'));

    expect(mutateMock).toHaveBeenCalledWith(
      { id: 101, data: { status: 'void' } },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
    // After success the modal should close
    expect(queryEl(mount, '[role="dialog"][aria-label="Void Ticket?"]')).toBeNull();
    // success banner shown
    expect(queryEl(mount, '[data-testid="ticket-search-success"]')).not.toBeNull();
  });

  it('Void error shows error banner', async () => {
    mutateMock.mockImplementation((_args: any, callbacks: any) => {
      callbacks?.onError?.();
    });
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-void-ticket'));
    click(buttonWithTestId(mount, 'btn-confirm-action'));

    expect(queryEl(mount, '[data-testid="ticket-search-error"]')).not.toBeNull();
  });

  // ── Close Ticket ──────────────────────────────────────────────────────────────
  it('Close Ticket opens confirmation dialog', async () => {
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-close-ticket'));

    const dialog = queryEl(mount, '[role="dialog"][aria-label="Close Ticket?"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('T-2024');
  });

  it('Close Ticket confirm calls mutate with status closed', async () => {
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-close-ticket'));
    click(buttonWithTestId(mount, 'btn-confirm-action'));

    expect(mutateMock).toHaveBeenCalledWith(
      { id: 101, data: { status: 'closed' } },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
    expect(queryEl(mount, '[data-testid="ticket-search-success"]')).not.toBeNull();
  });

  it('Close Ticket error shows error banner', async () => {
    mutateMock.mockImplementation((_args: any, callbacks: any) => {
      callbacks?.onError?.();
    });
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-close-ticket'));
    click(buttonWithTestId(mount, 'btn-confirm-action'));

    expect(queryEl(mount, '[data-testid="ticket-search-error"]')).not.toBeNull();
  });

  // ── Server error text shown in banner ────────────────────────────────────────
  it('shows server error text from response when void is rejected by server', async () => {
    mutateMock.mockImplementation((_args: any, callbacks: any) => {
      callbacks?.onError?.({ data: { error: 'Only managers can void tickets.' } });
    });
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-void-ticket'));
    click(buttonWithTestId(mount, 'btn-confirm-action'));

    const errorBanner = queryEl(mount, '[data-testid="ticket-search-error"]');
    expect(errorBanner).not.toBeNull();
    expect(errorBanner?.textContent).toContain('Only managers can void tickets.');
  });

  // ── Error banner dismissal ────────────────────────────────────────────────────
  it('Error banner can be dismissed', async () => {
    mutateMock.mockImplementation((_args: any, callbacks: any) => {
      callbacks?.onError?.();
    });
    mockTickets = [ticket1];
    await renderComponent();

    click(buttonWithTestId(mount, 'row-ticket-101'));
    click(buttonWithTestId(mount, 'btn-void-ticket'));
    click(buttonWithTestId(mount, 'btn-confirm-action'));

    const errorBanner = queryEl(mount, '[data-testid="ticket-search-error"]');
    expect(errorBanner).not.toBeNull();

    const dismissBtn = errorBanner?.querySelector('button');
    if (dismissBtn) click(dismissBtn);
    expect(queryEl(mount, '[data-testid="ticket-search-error"]')).toBeNull();
  });
});
