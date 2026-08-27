import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LabelPrint } from '@/components/PrintTemplates';
import type { Ticket } from '@/store';

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 42,
    ticketNo: 'T-0042',
    customerId: 7,
    status: 'ready',
    rackNo: null,
    technicianLocation: null,
    readyDate: '2026-08-20',
    pieces: 1,
    subtotal: 100,
    discount: 0,
    tax: 11.7,
    total: 101.7,
    paid: 0,
    balance: 101.7,
    notes: null,
    createdAt: '2026-08-19T12:00:00.000Z',
    closedAt: null,
    items: [
      {
        id: 1,
        ticketId: 42,
        serviceCode: 'R',
        description: 'Heel repair',
        color: null,
        material: null,
        brand: null,
        price: 100,
      },
    ],
    ...overrides,
  };
}

describe('LabelPrint', () => {
  it('prints two copies of the ticket number for the pair of workshop labels', () => {
    const markup = renderToStaticMarkup(
      createElement(LabelPrint, {
        ticket: makeTicket({ discount: 12.5, tax: 11.375, total: 98.875 }),
      }),
    );

    expect(markup.match(/T-0042/g)).toHaveLength(2);
    expect(markup).toContain('Heel repair');
  });

  it('still prints two copies when the ticket has no discount', () => {
    const markup = renderToStaticMarkup(
      createElement(LabelPrint, { ticket: makeTicket({ discount: 0, total: 113.00 }) }),
    );

    expect(markup.match(/T-0042/g)).toHaveLength(2);
  });
});