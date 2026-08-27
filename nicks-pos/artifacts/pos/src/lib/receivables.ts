export const FINANCE_CHARGE_RATE = 0.015;

export function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

export function financeChargeForBalance(balance: number, rate = FINANCE_CHARGE_RATE): number {
  if (!Number.isFinite(balance) || balance <= 0.005) return 0;
  return roundCents(balance * rate);
}

export function financeChargesByTicket(
  tickets: Array<{ id: number; balance: number }>,
  rate = FINANCE_CHARGE_RATE,
): Record<number, number> {
  const charges: Record<number, number> = {};
  for (const ticket of tickets) {
    const charge = financeChargeForBalance(Number(ticket.balance), rate);
    if (charge > 0) charges[ticket.id] = charge;
  }
  return charges;
}

export function ticketsForBatchPayment<T extends { balance: number; status?: string }>(tickets: T[]): T[] {
  return tickets.filter(ticket => Number(ticket.balance) > 0.005 && ticket.status !== 'void');
}
