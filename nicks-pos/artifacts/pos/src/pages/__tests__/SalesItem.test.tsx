import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SalesItem from '../SalesItem';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

// ---------- module mocks ----------

const mockInvalidate = vi.fn();
const mockMutate = vi.fn();
let mockIsPending = false;

const mockSalesItems = [
  { id: 1, name: 'Mink Oil', category: 'Polish & Cream', price: 9.99, stock: 5 },
  { id: 2, name: 'Dark Polish', category: 'Polish & Cream', price: 7.99, stock: 0 },
  { id: 3, name: 'Low Stock Item', category: 'Polish & Cream', price: 5.99, stock: 2 },
];

vi.mock('@workspace/api-client-react', () => ({
  useListSalesItems: () => ({ data: mockSalesItems, isLoading: false }),
  useCreateSalesTransaction: () => ({
    mutate: mockMutate,
    isPending: mockIsPending,
    reset: vi.fn(),
  }),
  getListSalesItemsQueryKey: () => ['/api/sales-items'],
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidate }),
}));

vi.mock('@/components/CenteredModal', () => ({
  CenteredModal: ({ isOpen, children, title }: { isOpen: boolean; children: React.ReactNode; title: string }) =>
    isOpen ? <div data-testid="modal" data-title={title}>{children}</div> : null,
}));

vi.mock('@/components/NumericKeypad', () => ({
  NumericKeypad: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <input data-testid="numpad" value={value} onChange={e => onChange(e.target.value)} />
  ),
}));

// ---------- test setup ----------

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  act(() => {
    root = createRoot(container);
    root.render(<SalesItem />);
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
  mockIsPending = false;
});

// ---------- helpers ----------

function addMinkOil() {
  const card = container.querySelector('[aria-label="Add Mink Oil to cart"]') as HTMLElement;
  act(() => { card.click(); });
}

function openPaymentModal() {
  addMinkOil();
  const checkoutBtn = Array.from(container.querySelectorAll('button')).find(b =>
    b.textContent?.includes('Checkout')
  ) as HTMLButtonElement;
  act(() => { checkoutBtn.click(); });
}

function setNumpad(valueInCents: string) {
  const numpad = container.querySelector('[data-testid="numpad"]') as HTMLInputElement;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(numpad, valueInCents);
    numpad.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function getCompleteBtn() {
  return Array.from(container.querySelectorAll('button')).find(b =>
    b.textContent?.includes('Complete Payment')
  ) as HTMLButtonElement;
}

// ---------- tests ----------

describe('SalesItem catalog', () => {
  it('renders in-stock items normally', () => {
    const cards = container.querySelectorAll('[role="button"]');
    expect(cards.length).toBeGreaterThanOrEqual(1);
  });

  it('marks out-of-stock items with aria-label', () => {
    const outBtn = container.querySelector('[aria-label="Dark Polish — out of stock"]');
    expect(outBtn).not.toBeNull();
  });

  it('shows "Out of stock" text for zero-stock items', () => {
    expect(container.textContent).toContain('Out of stock');
  });

  it('shows stock count for in-stock items', () => {
    expect(container.textContent).toContain('5 in stock');
  });

  it('does not add out-of-stock item to cart on click', () => {
    const outCard = container.querySelector('[aria-label="Dark Polish — out of stock"]') as HTMLElement;
    act(() => { outCard.click(); });
    expect(container.querySelector('.badge-success')).toBeNull();
  });

  it('adds in-stock item to cart on click', () => {
    addMinkOil();
    const badge = container.querySelector('.badge-success');
    expect(badge).not.toBeNull();
    expect(badge!.textContent).toBe('1');
  });

  it('+ button stops propagation and does not double-add', () => {
    // Click the nested + button specifically, not the card
    const plusBtns = Array.from(container.querySelectorAll('button[aria-label="Add Mink Oil to cart"]'));
    // There are two: the card itself (role=button div) and the + button inside
    // The actual <button> element with that aria-label is the + button
    const plusBtn = plusBtns.find(el => el.tagName === 'BUTTON') as HTMLButtonElement;
    expect(plusBtn).not.toBeNull();
    act(() => { plusBtn.click(); });
    const badge = container.querySelector('.badge-success');
    expect(badge!.textContent).toBe('1'); // only 1, not 2 (no double-add from propagation)
  });
});

describe('SalesItem stock enforcement in cart', () => {
  it('disables + qty button in cart when qty equals stock', () => {
    const card = container.querySelector('[aria-label="Add Low Stock Item to cart"]') as HTMLElement;
    act(() => { card.click(); }); // qty 1
    act(() => { card.click(); }); // qty 2 (at max of 2)
    const plusBtns = container.querySelectorAll('[aria-label="Increase quantity of Low Stock Item"]');
    const disabled = Array.from(plusBtns).find(b => (b as HTMLButtonElement).disabled);
    expect(disabled).not.toBeUndefined();
  });
});

describe('SalesItem checkout — taxable toggle', () => {
  it('TAX ON sends taxable:true in payload', () => {
    addMinkOil();
    openPaymentModal();
    setNumpad('9999'); // $99.99 — more than enough
    act(() => { getCompleteBtn().click(); });
    expect(mockMutate).toHaveBeenCalledOnce();
    const payload = mockMutate.mock.calls[0][0].data;
    expect(payload.taxable).toBe(true);
  });

  it('TAX OFF sends taxable:false in payload', () => {
    // Toggle tax off first
    const taxBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.includes('TAX')
    ) as HTMLButtonElement;
    act(() => { taxBtn.click(); }); // toggle to OFF
    addMinkOil();
    openPaymentModal();
    setNumpad('9999');
    act(() => { getCompleteBtn().click(); });
    expect(mockMutate).toHaveBeenCalledOnce();
    const payload = mockMutate.mock.calls[0][0].data;
    expect(payload.taxable).toBe(false);
  });
});

describe('SalesItem checkout — items payload', () => {
  it('sends only salesItemId + quantity (no client name/unitPrice)', () => {
    // openPaymentModal() already calls addMinkOil() internally — don't add again
    openPaymentModal();
    setNumpad('9999');
    act(() => { getCompleteBtn().click(); });
    expect(mockMutate).toHaveBeenCalledOnce();
    const { items } = mockMutate.mock.calls[0][0].data;
    expect(items).toHaveLength(1);
    expect(items[0]).toEqual({ salesItemId: 1, quantity: 1 });
    // Must NOT have name or unitPrice
    expect('name' in items[0]).toBe(false);
    expect('unitPrice' in items[0]).toBe(false);
  });
});

describe('SalesItem checkout flow', () => {
  it('checkout button is disabled when cart is empty', () => {
    const btn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Checkout')
    ) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it('checkout button is enabled after adding items', () => {
    addMinkOil();
    const btn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Checkout')
    ) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
  });

  it('payment modal opens on checkout click', () => {
    openPaymentModal();
    const modal = container.querySelector('[data-testid="modal"]');
    expect(modal).not.toBeNull();
    expect((modal as HTMLElement).getAttribute('data-title')).toBe('Payment');
  });
});

describe('SalesItem payment modal — cash underpayment guard', () => {
  it('Complete Payment is disabled with no tendered amount', () => {
    openPaymentModal();
    expect(getCompleteBtn().disabled).toBe(true);
  });

  it('Complete Payment is disabled when tendered < total (Mink Oil $9.99 + 13% tax = $11.29)', () => {
    openPaymentModal();
    setNumpad('500'); // $5.00 < $11.29
    expect(getCompleteBtn().disabled).toBe(true);
  });

  it('shows shortfall message when tendered < total', () => {
    openPaymentModal();
    setNumpad('500'); // $5.00
    const status = container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status!.textContent).toContain('Short by');
  });

  it('Complete Payment is enabled when tendered == total', () => {
    openPaymentModal();
    setNumpad('1129'); // $11.29 exact (9.99 * 1.13 rounded)
    expect(getCompleteBtn().disabled).toBe(false);
  });

  it('Complete Payment is enabled when tendered > total (overpayment)', () => {
    openPaymentModal();
    setNumpad('2000'); // $20.00 > total
    expect(getCompleteBtn().disabled).toBe(false);
  });

  it('shortfall message disappears when tendered becomes sufficient', () => {
    openPaymentModal();
    setNumpad('500');
    expect(container.querySelector('[role="status"]')).not.toBeNull();
    setNumpad('1129');
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it('does not call mutate when tendered is insufficient', () => {
    openPaymentModal();
    setNumpad('100'); // $1.00 short
    act(() => { getCompleteBtn().click(); });
    expect(mockMutate).not.toHaveBeenCalled();
  });
});
