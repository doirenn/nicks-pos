import type { ServiceCode, Ticket, TicketLine } from '../types'
import { taxOn, ticketSubtotal } from './money'

let seq = 246000

export function nextTicketNo(): string {
  seq += 1
  return `NSR-${String(seq).padStart(6, '0')}`
}

export function setTicketSeqFromExisting(tickets: Ticket[]) {
  let max = 246000
  for (const t of tickets) {
    const n = Number(t.ticketNo.replace(/\D/g, ''))
    if (!Number.isNaN(n) && n > max) max = n
  }
  seq = max
}

export function rackHintFromTicketNo(ticketNo: string): string {
  const digits = ticketNo.replace(/\D/g, '')
  if (!digits) return ''
  return digits.slice(-1)
}

export function serviceLabel(code: ServiceCode): string {
  const map: Record<ServiceCode, string> = {
    R: 'Repair',
    A: 'Alteration',
    S: 'Shine',
    D: 'Cleaning',
  }
  return map[code]
}

export function ticketTotals(ticket: Pick<Ticket, 'lines' | 'discount' | 'upCharge'>) {
  const sub = ticketSubtotal(ticket.lines)
  const afterAdj = Math.max(0, sub - ticket.discount + ticket.upCharge)
  const tax = taxOn(afterAdj)
  const total = Math.round((afterAdj + tax) * 100) / 100
  return { subtotal: sub, tax, total }
}

export function paidAmount(ticket: Ticket): number {
  return Math.round(ticket.payments.reduce((s, p) => s + p.amount, 0) * 100) / 100
}

export function lineSummary(line: TicketLine): string {
  return `${line.itemType} / ${line.color}. ${line.material} / ${line.description}`
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function addDaysISO(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function formatDate(iso: string): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${m}/${d}/${y}`
}
