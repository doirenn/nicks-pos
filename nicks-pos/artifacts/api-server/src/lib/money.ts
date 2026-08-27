export function roundMoney(value: number): number {
  return Number((value + Number.EPSILON).toFixed(2));
}

export function outstandingBalance(total: number, paid: number): number {
  return Math.max(0, roundMoney(total - paid));
}

export function paymentFitsBalance(amount: number, outstanding: number): boolean {
  return roundMoney(amount) <= outstanding + 0.005;
}
