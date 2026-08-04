import { useEffect, useRef } from 'react'
import JsBarcode from 'jsbarcode'
import type { Customer, Ticket } from '../types'
import { money } from './money'
import { formatDate, lineSummary, serviceLabel, ticketTotals } from './tickets'

export function paidOnTicket(ticket: Ticket) {
  return ticket.payments.reduce((s, p) => s + p.amount, 0)
}

export function ReceiptView({
  ticket,
  customer,
}: {
  ticket: Ticket
  customer: Customer | undefined
}) {
  const barcodeRef = useRef<SVGSVGElement>(null)
  const { subtotal, tax, total } = ticketTotals(ticket)
  const paid = paidOnTicket(ticket)

  useEffect(() => {
    if (barcodeRef.current) {
      JsBarcode(barcodeRef.current, ticket.ticketNo, {
        format: 'CODE128',
        width: 1.4,
        height: 48,
        displayValue: true,
        fontSize: 12,
        margin: 4,
      })
    }
  }, [ticket.ticketNo])

  return (
    <div className="print-only mx-auto max-w-[320px] bg-white p-4 text-black text-[12px] font-sans">
      <div className="text-center font-bold text-sm">NICK'S SHOE REPAIR</div>
      <div className="text-center text-[10px]">119 Yonge St Unit A, Toronto, ON M5C 1W4</div>
      <div className="text-center text-[10px]">(416) 924-5930</div>
      <hr className="my-2 border-black" />
      <div className="flex justify-between font-bold">
        <span>TICKET</span>
        <span>{ticket.ticketNo}</span>
      </div>
      <div>Drop-off: {formatDate(ticket.dropDate)}</div>
      <div>Ready: {formatDate(ticket.readyDate)}</div>
      {customer ? (
        <>
          <div className="mt-2 font-bold">MEMBER DETAILS</div>
          <div>
            {customer.lastName}, {customer.firstName}
          </div>
          {customer.membershipTier !== 'none' ? (
            <div>
              {customer.membershipId} ({customer.membershipTier})
            </div>
          ) : null}
          <div>Shines Remaining: {customer.shinesRemaining}</div>
          <div>Recon Remaining: {customer.reconRemaining}</div>
        </>
      ) : null}
      <div className="mt-2 font-bold">ITEMS</div>
      {ticket.lines.map((l) => (
        <div key={l.id} className="mb-1">
          <div className="font-semibold">{lineSummary(l)}</div>
          <div className="italic">{serviceLabel(l.category)}</div>
          <div className="flex justify-between">
            <span>Qty {l.qty}</span>
            <span>${money(l.price * l.qty)}</span>
          </div>
        </div>
      ))}
      <hr className="my-2 border-black" />
      <div className="flex justify-between">
        <span>Subtotal</span>
        <span>${money(subtotal)}</span>
      </div>
      <div className="flex justify-between">
        <span>HST (13%)</span>
        <span>${money(tax)}</span>
      </div>
      <div className="flex justify-between font-bold">
        <span>TOTAL</span>
        <span>${money(total)}</span>
      </div>
      <div className="flex justify-between">
        <span>Paid</span>
        <span>${money(paid)}</span>
      </div>
      <div className="flex justify-between font-bold">
        <span>Balance</span>
        <span>${money(Math.max(0, total - paid))}</span>
      </div>
      <div className="mt-3 flex justify-center">
        <svg ref={barcodeRef} />
      </div>
    </div>
  )
}

export function LabelsView({ ticket }: { ticket: Ticket }) {
  const refs = useRef<(SVGSVGElement | null)[]>([])

  useEffect(() => {
    ticket.lines.forEach((_, i) => {
      const el = refs.current[i]
      if (el) {
        JsBarcode(el, ticket.ticketNo, {
          format: 'CODE128',
          width: 1.2,
          height: 36,
          displayValue: false,
          margin: 2,
        })
      }
    })
  }, [ticket])

  return (
    <div className="print-only grid grid-cols-2 gap-3 bg-white p-4 text-black">
      {ticket.lines.flatMap((line, idx) =>
        [0, 1].map((copy) => (
          <div
            key={`${line.id}-${copy}`}
            className="border border-black p-2 text-[10px] w-[2.5in] min-h-[1.5in]"
          >
            <div className="flex justify-between">
              <div>
                <div>IN {formatDate(ticket.dropDate)}</div>
                <div>OUT {formatDate(ticket.readyDate)}</div>
              </div>
              <div className="flex h-8 w-8 items-center justify-center bg-black text-white text-lg font-bold">
                {line.category}
              </div>
            </div>
            <div className="mt-1 text-center font-bold text-xs">{ticket.ticketNo}</div>
            <div className="flex justify-center">
              <svg
                ref={(el) => {
                  if (copy === 0) refs.current[idx] = el
                }}
              />
            </div>
            <div className="font-semibold">{lineSummary(line)}</div>
            <div className="italic">{line.notes || line.description}</div>
          </div>
        )),
      )}
    </div>
  )
}
