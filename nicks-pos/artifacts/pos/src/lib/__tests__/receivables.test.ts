import { describe, expect, it } from 'vitest';
import {
  financeChargeForBalance,
  financeChargesByTicket,
  ticketsForBatchPayment,
} from '../receivables';

describe('statement A/R helpers', () => {
  it('charges 1.5% on overdue balances and skips paid tickets', () => {
    expect(financeChargeForBalance(100)).toBe(1.5);
    expect(financeChargeForBalance(0)).toBe(0);
    expect(financeChargesByTicket([
      { id: 1, balance: 100 },
      { id: 2, balance: 0 },
    ])).toEqual({ 1: 1.5 });
  });

  it('selects only tickets with a collectable balance', () => {
    expect(ticketsForBatchPayment([
      { id: 1, balance: 20, status: 'ready' },
      { id: 2, balance: 0, status: 'ready' },
      { id: 3, balance: 15, status: 'void' },
    ]).map(ticket => ticket.id)).toEqual([1]);
  });
});
