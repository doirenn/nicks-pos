export const HST_RATE = 0.13

export function money(n: number): string {
  return n.toFixed(2)
}

export function taxOn(subtotal: number, taxable = true): number {
  if (!taxable) return 0
  return Math.round(subtotal * HST_RATE * 100) / 100
}

export function ticketSubtotal(lines: { qty: number; price: number }[]): number {
  return Math.round(lines.reduce((s, l) => s + l.qty * l.price, 0) * 100) / 100
}
