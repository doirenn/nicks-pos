import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BevelButton, Panel, PosChrome } from '../components/PosChrome'
import { money } from '../lib/money'
import { formatDate, paidAmount, ticketTotals } from '../lib/tickets'
import { usePosStore } from '../store/posStore'

export function DropPickupPage() {
  const customers = usePosStore((s) => s.customers)
  const tickets = usePosStore((s) => s.tickets)
  const selectedCustomerId = usePosStore((s) => s.selectedCustomerId)
  const selectedTicketId = usePosStore((s) => s.selectedTicketId)
  const selectCustomer = usePosStore((s) => s.selectCustomer)
  const selectTicket = usePosStore((s) => s.selectTicket)
  const searchCustomers = usePosStore((s) => s.searchCustomers)
  const pickupTicket = usePosStore((s) => s.pickupTicket)
  const [q, setQ] = useState('')
  const nav = useNavigate()

  const customer = customers.find((c) => c.id === selectedCustomerId)
  const openTickets = useMemo(
    () =>
      tickets.filter(
        (t) =>
          t.customerId === selectedCustomerId &&
          t.status !== 'picked_up' &&
          t.status !== 'void',
      ),
    [tickets, selectedCustomerId],
  )
  const selectedTicket = tickets.find((t) => t.id === selectedTicketId)
  const results = q.trim() ? searchCustomers(q) : []

  const runSearch = () => {
    const hits = searchCustomers(q)
    if (hits[0]) {
      selectCustomer(hits[0].id)
      const t = tickets.find(
        (x) => x.customerId === hits[0].id && x.status !== 'picked_up' && x.status !== 'void',
      )
      selectTicket(t?.id ?? null)
    }
  }

  return (
    <PosChrome title="Drop & Pickup">
      <div className="mb-2 flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && runSearch()}
          placeholder="Name or Phone / Ticket / Acc No"
          className="flex-1 rounded border border-leather/40 bg-cream px-3 py-2 text-sm"
        />
        <BevelButton variant="cognac" onClick={runSearch}>
          Search
        </BevelButton>
        <Link to="/new-order">
          <BevelButton variant="cognac">Drop</BevelButton>
        </Link>
        <BevelButton
          onClick={() => selectedTicket && pickupTicket(selectedTicket.id)}
          disabled={!selectedTicket || selectedTicket.status !== 'ready'}
        >
          Pickup
        </BevelButton>
      </div>

      {results.length > 0 && q.trim() ? (
        <div className="mb-2 table-scroll rounded border border-leather/30 bg-cream">
          <table className="w-full text-left text-xs">
            <tbody>
              {results.map((c) => (
                <tr
                  key={c.id}
                  className="cursor-pointer border-b border-leather/10 hover:bg-cognac/20"
                  onClick={() => {
                    selectCustomer(c.id)
                    setQ('')
                  }}
                >
                  <td className="px-2 py-1.5">
                    {c.lastName}, {c.firstName}
                  </td>
                  <td className="px-2 py-1.5">{c.phone}</td>
                  <td className="px-2 py-1.5">{c.accountNo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="grid grid-cols-[1fr_1.1fr] gap-3 min-h-0">
        <div className="space-y-3">
          <Panel title="Customer Information">
            {customer ? (
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <div>
                  <span className="font-bold">Acct No:</span> {customer.accountNo}
                </div>
                <div>
                  <span className="font-bold">Type:</span> {customer.membershipTier}
                </div>
                <div className="col-span-2">
                  <span className="font-bold">Name:</span> {customer.lastName}, {customer.firstName}
                </div>
                <div className="col-span-2">
                  <span className="font-bold">Address:</span> {customer.address}, {customer.city}
                </div>
                <div>
                  <span className="font-bold">Phone:</span> {customer.phone}
                </div>
                <div>
                  <span className="font-bold">Shines:</span> {customer.shinesRemaining} / Recon:{' '}
                  {customer.reconRemaining}
                </div>
                <div className="col-span-2">
                  <span className="font-bold">Memo:</span> {customer.memo || '—'}
                </div>
              </div>
            ) : (
              <p className="text-xs text-charcoal/60">Search or create a customer</p>
            )}
          </Panel>

          <Panel title="Open Tickets">
            <div className="table-scroll">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-sand">
                  <tr>
                    <th className="p-1">Ticket</th>
                    <th className="p-1">Status</th>
                    <th className="p-1">Ready</th>
                    <th className="p-1">Pcs</th>
                    <th className="p-1">Rack</th>
                  </tr>
                </thead>
                <tbody>
                  {openTickets.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => selectTicket(t.id)}
                      className={`cursor-pointer border-t border-leather/10 ${
                        selectedTicketId === t.id ? 'bg-yellow-200' : ''
                      }`}
                    >
                      <td className="p-1 font-semibold">{t.ticketNo}</td>
                      <td className="p-1 uppercase">{t.status}</td>
                      <td className="p-1">{formatDate(t.readyDate)}</td>
                      <td className="p-1">{t.lines.length}</td>
                      <td className="p-1">{t.rackNo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <div className="flex flex-wrap gap-2">
            <Link to="/new-customer">
              <BevelButton>New Customer</BevelButton>
            </Link>
            <Link to="/new-customer?edit=1">
              <BevelButton disabled={!customer}>Edit Customer</BevelButton>
            </Link>
            <Link to="/edit-ticket">
              <BevelButton disabled={!selectedTicket}>Edit Ticket</BevelButton>
            </Link>
            <Link to="/last-20">
              <BevelButton>Last 20</BevelButton>
            </Link>
            <Link to="/payment-history">
              <BevelButton>Payment History</BevelButton>
            </Link>
            <Link to="/ticket-history">
              <BevelButton>Ticket History</BevelButton>
            </Link>
            <Link to="/pickup-order">
              <BevelButton>Pickup Order</BevelButton>
            </Link>
            <Link to="/quick-drop">
              <BevelButton>Quick Drop</BevelButton>
            </Link>
          </div>
        </div>

        <Panel title={selectedTicket ? `Ticket No ${selectedTicket.ticketNo}` : 'Ticket Detail'}>
          {selectedTicket ? (
            <>
              <div className="mb-2 grid grid-cols-2 gap-1 text-xs">
                <div>Drop Off: {formatDate(selectedTicket.dropDate)}</div>
                <div>Ready: {formatDate(selectedTicket.readyDate)}</div>
                <div>Pieces: {selectedTicket.lines.length}</div>
                <div>Tech: {selectedTicket.technician}</div>
              </div>
              <div className="table-scroll mb-2">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-sand">
                      <th className="p-1">Cat</th>
                      <th className="p-1">Qty</th>
                      <th className="p-1">Item</th>
                      <th className="p-1">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedTicket.lines.map((l) => (
                      <tr key={l.id} className="border-t border-leather/10 bg-yellow-100/60">
                        <td className="p-1 font-bold">{l.category}</td>
                        <td className="p-1">{l.qty}</td>
                        <td className="p-1">
                          {l.itemType} / {l.color}. {l.material} / {l.description}
                        </td>
                        <td className="p-1">{money(l.qty * l.price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(() => {
                const { subtotal, tax, total } = ticketTotals(selectedTicket)
                const paid = paidAmount(selectedTicket)
                return (
                  <div className="grid grid-cols-2 gap-1 text-xs font-semibold">
                    <div>Subtotal: {money(subtotal)}</div>
                    <div>Tax: {money(tax)}</div>
                    <div>Total: {money(total)}</div>
                    <div>Payment: {money(paid)}</div>
                    <div className="col-span-2 text-cognac">
                      Balance: {money(Math.max(0, total - paid))}
                    </div>
                  </div>
                )
              })()}
              <div className="mt-3 flex flex-wrap gap-2">
                <BevelButton variant="cognac" onClick={() => nav(`/print/${selectedTicket.id}`)}>
                  Print Ticket / Tags
                </BevelButton>
                <BevelButton
                  onClick={() => pickupTicket(selectedTicket.id)}
                  disabled={selectedTicket.status !== 'ready'}
                >
                  Complete Pickup
                </BevelButton>
              </div>
            </>
          ) : (
            <p className="text-xs text-charcoal/60">Select a ticket</p>
          )}
        </Panel>
      </div>
    </PosChrome>
  )
}
