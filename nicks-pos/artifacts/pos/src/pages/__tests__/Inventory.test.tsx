import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Inventory from '../Inventory';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

let tickets: Array<Record<string, unknown>> = [];

vi.mock('@workspace/api-client-react', () => ({
  useListTickets: () => ({ data: tickets, isLoading: false }),
}));

vi.mock('wouter', () => ({
  useLocation: () => ['/', () => {}],
}));

const SESSION_KEY = 'bff-inventory-session';

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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

function click(element: Element) {
  act(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

function buttonWithText(container: HTMLElement, text: string) {
  const button = [...container.querySelectorAll('button')].find(
    candidate => candidate.textContent?.replace(/\s+/g, ' ').includes(text),
  );
  if (!button) throw new Error(`Could not find button "${text}"`);
  return button;
}

describe('Physical inventory sessions', () => {
  let root: Root;
  let mount: HTMLDivElement;

  beforeEach(() => {
    tickets = [
      {
        id: 1,
        ticketNumber: '1042',
        customerName: 'Alex Runner',
        rackNumber: 'A-01',
      },
      {
        id: 2,
        ticketNumber: '1043',
        customerName: 'Morgan Sole',
        rackNumber: 'A-02',
      },
    ];
    window.localStorage.clear();
    document.body.innerHTML = '';
    mount = document.createElement('div');
    document.body.appendChild(mount);
    root = createRoot(mount);
  });

  afterEach(() => {
    act(() => root.unmount());
    window.localStorage.clear();
    document.body.innerHTML = '';
  });

  function renderInventory() {
    act(() => {
      root.render(<Inventory />);
    });
  }

  it('restores today’s scan results and starts a clean session on request', () => {
    window.localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        date: localDateKey(),
        startedAt: '2026-08-19T09:00:00.000Z',
        scanned: [[1, {
          ticketId: 1,
          ticketNumber: '1042',
          status: 'found',
          scannedRack: 'A-01',
          expectedRack: 'A-01',
        }]],
      }),
    );

    renderInventory();

    expect(mount.textContent).toContain('Progress: 1 / 2 scanned');
    expect(mount.textContent).toContain('In Store ✓');
    expect(mount.textContent).toContain('A-01');

    click(buttonWithText(mount, 'Clear / Start New Session'));

    expect(mount.textContent).toContain('Progress: 0 / 2 scanned');
    expect(JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? '{}')).toMatchObject({
      date: localDateKey(),
      scanned: [],
    });
  });

  it('does not restore a session from a previous calendar day', () => {
    window.localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        date: '2000-01-01',
        startedAt: '2000-01-01T09:00:00.000Z',
        scanned: [[1, {
          ticketId: 1,
          ticketNumber: '1042',
          status: 'found',
        }]],
      }),
    );

    renderInventory();

    expect(mount.textContent).toContain('Progress: 0 / 2 scanned');
    expect(JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? '{}')).toMatchObject({
      date: localDateKey(),
      scanned: [],
    });
  });

  it('removes saved progress once every open ticket has been scanned', () => {
    tickets = [tickets[0]];
    renderInventory();

    const ticketInput = mount.querySelector(
      'input[placeholder^="Ticket number"]',
    ) as HTMLInputElement;
    setInputValue(ticketInput, '1042');
    click(buttonWithText(mount, 'Scan'));

    expect(mount.textContent).toContain('Progress: 1 / 1 scanned');
    expect(window.localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});