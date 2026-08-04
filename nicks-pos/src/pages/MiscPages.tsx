import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BevelButton, Panel, PosChrome } from '../components/PosChrome'
import { money, taxOn } from '../lib/money'
import { formatDate, paidAmount, ticketTotals } from '../lib/tickets'
import { SALES_CATEGORIES } from '../data/seed'
import { usePosStore } from '../store/posStore'
import type { ServiceCode } from '../types'

export function EditTicketPage() {
  const ticket = usePosStore((s) => s.tickets.find((t) => t.id === s.selectedTicketId))
  const updateTicket = usePosStore((s) => s.updateTicket)
  const nav = useNavigate()
  if (!ticket) {
    return (
      <PosChrome title="Edit Ticket">
        <p className="text-sm">No ticket selected.</p>
        <BevelButton className="mt-2" onClick={() => nav('/drop-pickup')}>
          Back
        </BevelButton>
      </PosChrome>
    )
  }
  return (
    <PosChrome title={`Edit ${ticket.ticketNo}`}>
      <Panel>
        <label className="text-xs font-bold uppercase block">
          Ready Date
          <input
            type="date"
            className="mt-1 w-full max-w-xs rounded border bg-cream px-2 py-1.5"
            value={ticket.readyDate}
            onChange={(e) => updateTicket(ticket.id, { readyDate: e.target.value })}
          />
        </label>
        <label className="mt-3 text-xs font-bold uppercase block">
          Notes
          <textarea
            className="mt-1 w-full rounded border bg-cream px-2 py-1.5"
            value={ticket.notes}
            onChange={(e) => updateTicket(ticket.id, { notes: e.target.value })}
          />
        </label>
        <div className="table-scroll mt-3">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-sand">
                <th className="p-1">Cat</th>
                <th className="p-1">Item</th>
                <th className="p-1">Price</th>
              </tr>
            </thead>
            <tbody>
              {ticket.lines.map((l) => (
                <tr key={l.id} className="border-t">
                  <td className="p-1">{l.category}</td>
                  <td className="p-1">
                    {l.itemType} — {l.description}
                  </td>
                  <td className="p-1">
                    <input
                      type="number"
                      className="w-20 rounded border bg-cream px-1"
                      value={l.price}
                      onChange={(e) =>
                        updateTicket(ticket.id, {
                          lines: ticket.lines.map((x) =>
                            x.id === l.id ? { ...x, price: Number(e.target.value) } : x,
                          ),
                        })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <BevelButton className="mt-3" variant="cognac" onClick={() => nav('/drop-pickup')}>
          Save & Close
        </BevelButton>
      </Panel>
    </PosChrome>
  )
}

export function PickupOrderPage() {
  const tickets = usePosStore((s) => s.tickets.filter((t) => t.status === 'ready'))
  const customers = usePosStore((s) => s.customers)
  const pickupTicket = usePosStore((s) => s.pickupTicket)
  const selectTicket = usePosStore((s) => s.selectTicket)
  const nav = useNavigate()
  return (
    <PosChrome title="Pickup Order">
      <div className="table-scroll max-h-[480px]">
        <table className="w-full text-xs text-left">
          <thead className="sticky top-0 bg-sand">
            <tr>
              <th className="p-2">Ticket</th>
              <th className="p-2">Customer</th>
              <th className="p-2">Ready</th>
              <th className="p-2">Rack</th>
              <th className="p-2">Total</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => {
              const c = customers.find((x) => x.id === t.customerId)
              const { total } = ticketTotals(t)
              return (
                <tr key={t.id} className="border-t border-leather/10">
                  <td className="p-2 font-semibold">{t.ticketNo}</td>
                  <td className="p-2">
                    {c ? `${c.lastName}, ${c.firstName}` : '—'}
                  </td>
                  <td className="p-2">{formatDate(t.readyDate)}</td>
                  <td className="p-2">{t.rackNo}</td>
                  <td className="p-2">${money(total)}</td>
                  <td className="p-2">
                    <BevelButton
                      variant="cognac"
                      onClick={() => {
                        selectTicket(t.id)
                        pickupTicket(t.id)
                      }}
                    >
                      Pickup
                    </BevelButton>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <BevelButton className="mt-3" onClick={() => nav('/drop-pickup')}>
        Close
      </BevelButton>
    </PosChrome>
  )
}

export function QuickDropPage() {
  const createCustomer = usePosStore((s) => s.createCustomer)
  const createTicket = usePosStore((s) => s.createTicket)
  const staff = usePosStore((s) => s.currentStaff)
  const nav = useNavigate()
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('Heel tip')
  const [price, setPrice] = useState(15)
  const [cat, setCat] = useState<ServiceCode>('R')

  const submit = () => {
    const [firstName, ...rest] = name.trim().split(/\s+/)
    const lastName = rest.join(' ') || 'Walk-in'
    const c = createCustomer({
      firstName: firstName || 'Walk-in',
      lastName,
      phone: phone || '0000000000',
      email: '',
      address: '',
      city: 'Toronto',
      province: 'ON',
      postalCode: '',
      memo: 'Quick drop',
      membershipTier: 'none',
      membershipId: '',
      shinesRemaining: 0,
      reconRemaining: 0,
    })
    const ticket = createTicket({
      customerId: c.id,
      readyDate: new Date().toISOString().slice(0, 10),
      technician: staff?.name ?? '',
      instantService: true,
      status: 'picked_up',
      prepay: price * 1.13,
      lines: [
        {
          category: cat,
          itemType: 'Quick',
          color: 'N/A',
          material: 'N/A',
          description: desc,
          qty: 1,
          price,
          notes: 'Instant service',
        },
      ],
    })
    nav(`/print/${ticket.id}`)
  }

  return (
    <PosChrome title="Quick Drop / Instant Service">
      <Panel>
        <p className="mb-3 text-xs text-charcoal/70">
          Skips racking/pickup wait — for jobs under ~30 minutes.
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="font-bold uppercase">
            Name
            <input
              className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="font-bold uppercase">
            Phone
            <input
              className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <label className="font-bold uppercase">
            Service
            <select
              className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
              value={cat}
              onChange={(e) => setCat(e.target.value as ServiceCode)}
            >
              <option value="R">Repair</option>
              <option value="S">Shine</option>
              <option value="A">Alteration</option>
              <option value="D">Cleaning</option>
            </select>
          </label>
          <label className="font-bold uppercase">
            Price
            <input
              type="number"
              className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
            />
          </label>
          <label className="col-span-2 font-bold uppercase">
            Description
            <input
              className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </label>
        </div>
        <div className="mt-3 flex gap-2">
          <BevelButton variant="cognac" onClick={submit}>
            Complete Instant Service
          </BevelButton>
          <BevelButton onClick={() => nav('/drop-pickup')}>Cancel</BevelButton>
        </div>
      </Panel>
    </PosChrome>
  )
}

export function TicketSearchPage() {
  const tickets = usePosStore((s) => s.tickets)
  const customers = usePosStore((s) => s.customers)
  const selectTicket = usePosStore((s) => s.selectTicket)
  const selectCustomer = usePosStore((s) => s.selectCustomer)
  const voidTicket = usePosStore((s) => s.voidTicket)
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const filtered = tickets.filter((t) => {
    if (!q.trim()) return true
    const c = customers.find((x) => x.id === t.customerId)
    const blob = `${t.ticketNo} ${t.rackNo} ${c?.accountNo} ${c?.lastName} ${c?.firstName}`.toLowerCase()
    return blob.includes(q.trim().toLowerCase())
  })

  return (
    <PosChrome title="Ticket Search">
      <div className="mb-2 flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ticket / Tag / Rack / Customer"
          className="flex-1 rounded border bg-cream px-3 py-2 text-sm"
        />
        <span className="text-xs font-bold self-center">Total: {filtered.length}</span>
      </div>
      <div className="table-scroll max-h-[420px]">
        <table className="w-full text-xs text-left">
          <thead className="sticky top-0 bg-sand">
            <tr>
              <th className="p-1">Ticket</th>
              <th className="p-1">Ready</th>
              <th className="p-1">Status</th>
              <th className="p-1">Customer</th>
              <th className="p-1">Rack</th>
              <th className="p-1">Total</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((t) => {
              const c = customers.find((x) => x.id === t.customerId)
              return (
                <tr
                  key={t.id}
                  className="border-t cursor-pointer hover:bg-cognac/15"
                  onClick={() => {
                    selectTicket(t.id)
                    selectCustomer(t.customerId)
                  }}
                >
                  <td className="p-1 font-semibold">{t.ticketNo}</td>
                  <td className="p-1">{formatDate(t.readyDate)}</td>
                  <td className="p-1 uppercase">{t.status}</td>
                  <td className="p-1">{c ? `${c.lastName}, ${c.firstName}` : '—'}</td>
                  <td className="p-1">{t.rackNo}</td>
                  <td className="p-1">${money(ticketTotals(t).total)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <BevelButton onClick={() => nav('/drop-pickup')}>View Customer</BevelButton>
        <BevelButton onClick={() => nav('/edit-ticket')}>Edit Ticket</BevelButton>
        <BevelButton onClick={() => nav('/print/' + (usePosStore.getState().selectedTicketId ?? ''))}>
          Print
        </BevelButton>
        <BevelButton
          onClick={() => {
            const id = usePosStore.getState().selectedTicketId
            if (id) voidTicket(id)
          }}
        >
          Void
        </BevelButton>
        <BevelButton onClick={() => nav('/home')}>Close</BevelButton>
      </div>
    </PosChrome>
  )
}

export function SalesItemPage() {
  const products = usePosStore((s) => s.products)
  const cart = usePosStore((s) => s.cart)
  const taxable = usePosStore((s) => s.cartTaxable)
  const addCartItem = usePosStore((s) => s.addCartItem)
  const updateCartQty = usePosStore((s) => s.updateCartQty)
  const removeCartLine = usePosStore((s) => s.removeCartLine)
  const setCartTaxable = usePosStore((s) => s.setCartTaxable)
  const completeRetailSale = usePosStore((s) => s.completeRetailSale)
  const [cat, setCat] = useState(SALES_CATEGORIES[0])
  const [selectedCart, setSelectedCart] = useState<string | null>(null)
  const items = products.filter((p) => p.category === cat)
  const sub = cart.reduce((s, l) => s + l.qty * l.price, 0)
  const tax = taxOn(sub, taxable)
  const total = Math.round((sub + tax) * 100) / 100

  return (
    <PosChrome title="Sales Item">
      <div className="grid grid-cols-[1fr_280px] gap-3 mb-3">
        <div className="table-scroll max-h-28 border rounded bg-cream">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-sand">
                <th className="p-1 text-left">Qty</th>
                <th className="p-1 text-left">Item</th>
                <th className="p-1 text-left">Price</th>
              </tr>
            </thead>
            <tbody>
              {cart.map((l) => (
                <tr
                  key={l.id}
                  className={`border-t cursor-pointer ${selectedCart === l.id ? 'bg-yellow-200' : ''}`}
                  onClick={() => setSelectedCart(l.id)}
                >
                  <td className="p-1">{l.qty}</td>
                  <td className="p-1">{l.name}</td>
                  <td className="p-1">{money(l.price * l.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="text-sm font-bold space-y-1">
          <div>Subtotal: ${money(sub)}</div>
          <div>Tax: ${money(tax)}</div>
          <div className="text-cognac text-lg">Total: ${money(total)}</div>
          <div className="flex gap-1 flex-wrap">
            <BevelButton
              onClick={() => selectedCart && updateCartQty(selectedCart, (cart.find((c) => c.id === selectedCart)?.qty ?? 1) + 1)}
            >
              Qty+
            </BevelButton>
            <BevelButton onClick={() => selectedCart && removeCartLine(selectedCart)}>
              Delete
            </BevelButton>
            <BevelButton active={taxable} onClick={() => setCartTaxable(true)}>
              Taxable
            </BevelButton>
            <BevelButton active={!taxable} onClick={() => setCartTaxable(false)}>
              Exempt
            </BevelButton>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1 mb-2">
        {SALES_CATEGORIES.map((c) => (
          <BevelButton key={c} active={cat === c} onClick={() => setCat(c)}>
            {c}
          </BevelButton>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2 table-scroll max-h-52">
        {items.map((p) => (
          <button
            key={p.id}
            type="button"
            className="bevel rounded bg-sand p-2 text-left text-xs"
            onClick={() => addCartItem({ productId: p.id, name: p.name, qty: 1, price: p.price })}
          >
            <div className="font-bold">{p.name}</div>
            <div>${money(p.price)}</div>
            <div className="text-[10px] opacity-70">OH: {p.onHand}</div>
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-1">
        {[1, 3, 5, 10, 20].map((n) => (
          <BevelButton key={n} onClick={() => addCartItem({ name: `Adj $${n}`, qty: 1, price: n })}>
            ${n}
          </BevelButton>
        ))}
        <BevelButton
          variant="cognac"
          onClick={() => {
            completeRetailSale()
            alert(`Sale complete: $${money(total)}`)
          }}
        >
          Complete Sale
        </BevelButton>
        <Link to="/home">
          <BevelButton>Close</BevelButton>
        </Link>
      </div>
    </PosChrome>
  )
}

export function RackingPage() {
  const tickets = usePosStore((s) =>
    s.tickets.filter((t) => t.status === 'open' || t.status === 'in_progress'),
  )
  const assignRack = usePosStore((s) => s.assignRack)
  const markReady = usePosStore((s) => s.markReady)
  const [selected, setSelected] = useState<string | null>(null)
  const [digits, setDigits] = useState('')
  const nav = useNavigate()
  const ticket = tickets.find((t) => t.id === selected)

  return (
    <PosChrome title="Racking">
      <div className="grid grid-cols-[1fr_220px] gap-3">
        <div className="table-scroll max-h-[420px]">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-sand">
              <tr>
                <th className="p-2">To be processed</th>
                <th className="p-2">Ready</th>
                <th className="p-2">Hint (last digit)</th>
                <th className="p-2">Rack</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr
                  key={t.id}
                  className={`border-t cursor-pointer ${selected === t.id ? 'bg-yellow-200' : ''}`}
                  onClick={() => {
                    setSelected(t.id)
                    setDigits(t.rackNo)
                  }}
                >
                  <td className="p-2 font-semibold">{t.ticketNo}</td>
                  <td className="p-2">{formatDate(t.readyDate)}</td>
                  <td className="p-2">{t.ticketNo.replace(/\D/g, '').slice(-1)}</td>
                  <td className="p-2">{t.rackNo || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <div className="bevel rounded bg-cream p-3 text-center font-mono text-2xl mb-2 min-h-12">
            {digits || '—'}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '↵'].map((k) => (
              <button
                key={k}
                type="button"
                className="bevel rounded bg-sand py-3 font-bold"
                onClick={() => {
                  if (k === 'C') setDigits('')
                  else if (k === '↵' && selected) {
                    assignRack(selected, digits)
                    markReady(selected)
                  } else if (k !== '↵') setDigits((d) => (d + k).slice(0, 4))
                }}
              >
                {k}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-charcoal/70">
            Nick&apos;s racking: last digit of ticket # = section. Selected:{' '}
            {ticket?.ticketNo ?? 'none'}
          </p>
        </div>
      </div>
      <BevelButton className="mt-3" onClick={() => nav('/home')}>
        Close
      </BevelButton>
    </PosChrome>
  )
}

export function Last20Page() {
  const customers = usePosStore((s) => s.customers.slice().reverse().slice(0, 20))
  const selectCustomer = usePosStore((s) => s.selectCustomer)
  const nav = useNavigate()
  return (
    <PosChrome title="Last 20 Customers">
      <div className="table-scroll max-h-[480px]">
        <table className="w-full text-xs text-left">
          <tbody>
            {customers.map((c) => (
              <tr
                key={c.id}
                className="border-t cursor-pointer hover:bg-cognac/15"
                onClick={() => {
                  selectCustomer(c.id)
                  nav('/drop-pickup')
                }}
              >
                <td className="p-2">
                  {c.lastName}, {c.firstName}
                </td>
                <td className="p-2">{c.phone}</td>
                <td className="p-2">{c.accountNo}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PosChrome>
  )
}

export function PaymentHistoryPage() {
  const tickets = usePosStore((s) => s.tickets.filter((t) => t.customerId === s.selectedCustomerId))
  const payments = tickets.flatMap((t) =>
    t.payments.map((p) => ({ ...p, ticketNo: t.ticketNo })),
  )
  return (
    <PosChrome title="Payment History">
      <div className="table-scroll max-h-[480px]">
        <table className="w-full text-xs text-left">
          <thead className="bg-sand sticky top-0">
            <tr>
              <th className="p-2">Ticket</th>
              <th className="p-2">Amount</th>
              <th className="p-2">Method</th>
              <th className="p-2">When</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="p-2">{p.ticketNo}</td>
                <td className="p-2">${money(p.amount)}</td>
                <td className="p-2 uppercase">{p.method}</td>
                <td className="p-2">{new Date(p.at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PosChrome>
  )
}

export function TicketHistoryPage() {
  const tickets = usePosStore((s) => s.tickets.filter((t) => t.customerId === s.selectedCustomerId))
  return (
    <PosChrome title="Ticket History">
      <div className="table-scroll max-h-[480px]">
        <table className="w-full text-xs text-left">
          <thead className="bg-sand sticky top-0">
            <tr>
              <th className="p-2">Ticket</th>
              <th className="p-2">Status</th>
              <th className="p-2">Drop</th>
              <th className="p-2">Ready</th>
              <th className="p-2">Total</th>
              <th className="p-2">Paid</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.id} className="border-t">
                <td className="p-2 font-semibold">{t.ticketNo}</td>
                <td className="p-2 uppercase">{t.status}</td>
                <td className="p-2">{formatDate(t.dropDate)}</td>
                <td className="p-2">{formatDate(t.readyDate)}</td>
                <td className="p-2">${money(ticketTotals(t).total)}</td>
                <td className="p-2">${money(paidAmount(t))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PosChrome>
  )
}
