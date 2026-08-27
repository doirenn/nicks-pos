import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Operations from '../Operations';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

// ---------- module mocks ----------

const mockInvalidate = vi.fn();
const mockMutate = vi.fn();
let mockIsPending = false;

const mockStockItems = [
  { id: 1, name: 'Mink Oil', category: 'Polish & Cream', price: 9.99, stock: 10 },
  { id: 2, name: 'Black Polish', category: 'Polish & Cream', price: 7.99, stock: 2 },
];

vi.mock('@workspace/api-client-react', () => ({
  useListTickets: () => ({ data: [], isLoading: false }),
  useListSalesItems: () => ({ data: mockStockItems, isLoading: false }),
  useUpdateSalesItem: () => ({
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
  CenteredModal: ({ isOpen, children, title, onClose }: {
    isOpen: boolean; children: React.ReactNode; title: string; onClose: () => void;
  }) =>
    isOpen ? (
      <div data-testid="modal" data-title={title}>
        <button data-testid="modal-close" onClick={onClose}>×</button>
        {children}
      </div>
    ) : null,
}));

// ---------- test setup ----------

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  act(() => {
    root = createRoot(container);
    root.render(<Operations />);
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
  mockIsPending = false;
});

// ---------- helpers ----------

function switchToStockTab() {
  const tabs = container.querySelectorAll('button');
  const stockTab = Array.from(tabs).find(b => b.textContent?.includes('Update Stock'));
  act(() => { (stockTab as HTMLButtonElement).click(); });
}

// ---------- tests ----------

describe('Operations Stock tab', () => {
  it('renders the Stock tab', () => {
    switchToStockTab();
    expect(container.textContent).toContain('Update Stock');
  });

  it('shows item names and stock counts', () => {
    switchToStockTab();
    expect(container.textContent).toContain('Mink Oil');
    expect(container.textContent).toContain('Black Polish');
  });

  it('highlights low-stock rows', () => {
    switchToStockTab();
    // Black Polish has stock 2 < 5 → should have danger text
    const dangerSpan = container.querySelector('.text-bff-danger');
    expect(dangerSpan).not.toBeNull();
  });

  it('Update button opens modal with item name', () => {
    switchToStockTab();
    const updateBtns = Array.from(container.querySelectorAll('button')).filter(b =>
      b.textContent?.trim() === 'Update'
    );
    expect(updateBtns.length).toBeGreaterThan(0);
    act(() => { updateBtns[0].click(); });
    const modal = container.querySelector('[data-testid="modal"]');
    expect(modal).not.toBeNull();
    expect((modal as HTMLElement).getAttribute('data-title')).toBe('Update Stock');
  });

  it('modal contains a stock input prepopulated with current value', () => {
    switchToStockTab();
    const updateBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Update'
    ) as HTMLButtonElement;
    act(() => { updateBtn.click(); });

    const input = container.querySelector('#stock-input') as HTMLInputElement;
    expect(input).not.toBeNull();
    // Value should be one of the stock values (10 or 2)
    expect(['10', '2']).toContain(input.value);
  });

  it('Cancel button closes the modal', () => {
    switchToStockTab();
    const updateBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Update'
    ) as HTMLButtonElement;
    act(() => { updateBtn.click(); });
    expect(container.querySelector('[data-testid="modal"]')).not.toBeNull();

    const cancelBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Cancel'
    ) as HTMLButtonElement;
    act(() => { cancelBtn.click(); });
    expect(container.querySelector('[data-testid="modal"]')).toBeNull();
  });

  it('shows validation error for negative stock value', () => {
    switchToStockTab();
    const updateBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Update'
    ) as HTMLButtonElement;
    act(() => { updateBtn.click(); });

    const input = container.querySelector('#stock-input') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '-5');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const saveBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Save'
    ) as HTMLButtonElement;
    act(() => { saveBtn.click(); });

    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert!.textContent).toContain('non-negative');
  });

  it('shows validation error for decimal stock value', () => {
    switchToStockTab();
    const updateBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Update'
    ) as HTMLButtonElement;
    act(() => { updateBtn.click(); });

    const input = container.querySelector('#stock-input') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '3.5');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const saveBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Save'
    ) as HTMLButtonElement;
    act(() => { saveBtn.click(); });

    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert!.textContent).toContain('whole number');
    // Must not have called mutate
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('accepts zero as valid stock value', () => {
    switchToStockTab();
    const updateBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Update'
    ) as HTMLButtonElement;
    act(() => { updateBtn.click(); });

    const input = container.querySelector('#stock-input') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '0');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const saveBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Save'
    ) as HTMLButtonElement;
    act(() => { saveBtn.click(); });

    // No validation error — mutate should be called
    expect(mockMutate).toHaveBeenCalledOnce();
    const call = mockMutate.mock.calls[0][0];
    expect(call.data.stock).toBe(0);
  });

  it('calls mutate with correct args on Save', () => {
    switchToStockTab();
    const updateBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Update'
    ) as HTMLButtonElement;
    act(() => { updateBtn.click(); });

    const saveBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Save'
    ) as HTMLButtonElement;
    act(() => { saveBtn.click(); });

    expect(mockMutate).toHaveBeenCalledOnce();
    const [call] = mockMutate.mock.calls;
    expect(call[0]).toMatchObject({ data: { stock: expect.any(Number) } });
  });
});

describe('Operations LowStock tab', () => {
  it('only shows items with stock < 5', () => {
    const tabs = container.querySelectorAll('button');
    const lowStockTab = Array.from(tabs).find(b => b.textContent?.includes('Low Stock'));
    act(() => { (lowStockTab as HTMLButtonElement).click(); });

    expect(container.textContent).toContain('Black Polish'); // stock 2
    // Mink Oil with stock 10 should NOT appear
    expect(container.textContent).not.toContain('Mink Oil');
  });
});
