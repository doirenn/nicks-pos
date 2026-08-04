import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { BevelButton, Panel, PosChrome } from '../components/PosChrome'
import { money } from '../lib/money'
import { formatDate, ticketTotals, todayISO, addDaysISO } from '../lib/tickets'
import { usePosStore } from '../store/posStore'
import type { ServiceCode } from '../types'

export function OperationsPage() {
  const [tab, setTab] = useState<'ops' | 'sales' | 'stock' | 'low'>('ops')
  const tickets = usePosStore((s) => s.tickets)
  const products = usePosStore((s) => s.products)
  const customers = usePosStore((s) => s.customers)
  const [filter, setFilter] = useState<'today' | 'tomorrow' | 'all'>('all')
  const nav = useNavigate()

  const wip = useMemo(() => {
    return tickets.filter((t) => {
      if (t.status === 'picked_up' || t.status === 'void') return false
      if (filter === 'today') return t.readyDate === todayISO()
      if (filter === 'tomorrow') return t.readyDate === addDaysISO(1)
      return true
    })
  }, [tickets, filter])

  const has = (t: (typeof tickets)[0], c: ServiceCode) => t.lines.some((l) => l.category === c)

  return (
    <PosChrome title="Operations">
      <div className="mb-2 flex gap-1">
        {(
          [
            ['ops', 'Operations'],
            ['sales', 'Sales History'],
            ['stock', 'Update Stock'],
            ['low', 'Insufficient Stock'],
          ] as const
        ).map(([k, label]) => (
          <BevelButton key={k} active={tab === k} onClick={() => setTab(k)}>
            {label}
          </BevelButton>
        ))}
      </div>

      {tab === 'ops' ? (
        <>
          <div className="mb-2 flex gap-1">
            {(['today', 'tomorrow', 'all'] as const).map((f) => (
              <BevelButton key={f} active={filter === f} onClick={() => setFilter(f)}>
                {f}
              </BevelButton>
            ))}
          </div>
          <div className="table-scroll max-h-[400px]">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-sand">
                <tr>
                  <th className="p-1">Ticket</th>
                  <th className="p-1">Name</th>
                  <th className="p-1">Ready</th>
                  <th className="p-1">Amt</th>
                  <th className="p-1">R</th>
                  <th className="p-1">A</th>
                  <th className="p-1">D</th>
                  <th className="p-1">S</th>
                </tr>
              </thead>
              <tbody>
                {wip.map((t) => {
                  const c = customers.find((x) => x.id === t.customerId)
                  return (
                    <tr key={t.id} className="border-t">
                      <td className="p-1 font-semibold">{t.ticketNo}</td>
                      <td className="p-1">{c ? `${c.lastName}` : '—'}</td>
                      <td className="p-1">{formatDate(t.readyDate)}</td>
                      <td className="p-1">${money(ticketTotals(t).total)}</td>
                      {(['R', 'A', 'D', 'S'] as const).map((code) => (
                        <td
                          key={code}
                          className={`p-1 text-center ${has(t, code) ? 'bg-cognac/40 font-bold' : ''}`}
                        >
                          {has(t, code) ? code : ''}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {tab === 'sales' ? (
        <div className="table-scroll max-h-[420px]">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-sand">
              <tr>
                <th className="p-1">Ticket</th>
                <th className="p-1">Total</th>
                <th className="p-1">Created</th>
                <th className="p-1">Status</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id} className="border-t">
                  <td className="p-1">{t.ticketNo}</td>
                  <td className="p-1">${money(ticketTotals(t).total)}</td>
                  <td className="p-1">{formatDate(t.dropDate)}</td>
                  <td className="p-1 uppercase">{t.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {(tab === 'stock' || tab === 'low') && (
        <div className="table-scroll max-h-[420px]">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-sand">
              <tr>
                <th className="p-1">Item</th>
                <th className="p-1">UPC</th>
                <th className="p-1">Cost</th>
                <th className="p-1">Retail</th>
                <th className="p-1">On Hand</th>
                <th className="p-1">Min</th>
              </tr>
            </thead>
            <tbody>
              {products
                .filter((p) => (tab === 'low' ? p.onHand <= p.minStock : true))
                .slice(0, 40)
                .map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className="p-1">{p.name}</td>
                    <td className="p-1">{p.upc}</td>
                    <td className="p-1">${money(p.cost)}</td>
                    <td className="p-1">${money(p.price)}</td>
                    <td className="p-1">{p.onHand}</td>
                    <td className="p-1">{p.minStock}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      <BevelButton className="mt-3" onClick={() => nav('/home')}>
        Close
      </BevelButton>
    </PosChrome>
  )
}

export function SchedulePage() {
  const schedule = usePosStore((s) => s.schedule)
  const addSchedule = usePosStore((s) => s.addSchedule)
  const deleteSchedule = usePosStore((s) => s.deleteSchedule)
  const [text, setText] = useState('')
  const [selected, setSelected] = useState<string | null>(null)

  return (
    <PosChrome title="Schedule">
      <div className="table-scroll max-h-[360px] mb-3 border rounded bg-cream">
        {schedule.length === 0 ? (
          <p className="p-8 text-center text-xs text-charcoal/50">No scheduled items</p>
        ) : (
          <ul>
            {schedule.map((s) => (
              <li
                key={s.id}
                className={`cursor-pointer border-b px-3 py-2 text-xs ${selected === s.id ? 'bg-yellow-200' : ''}`}
                onClick={() => setSelected(s.id)}
              >
                <span className="font-bold">{s.time}</span> — {s.text}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex gap-2">
        <input
          className="flex-1 rounded border bg-cream px-2 py-1.5 text-sm"
          placeholder="New entry text"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <BevelButton
          variant="cognac"
          onClick={() => {
            if (!text.trim()) return
            addSchedule({ date: todayISO(), time: '9:00 AM', text })
            setText('')
          }}
        >
          Add New
        </BevelButton>
        <BevelButton
          disabled={!selected}
          onClick={() => selected && deleteSchedule(selected)}
        >
          Delete
        </BevelButton>
        <Link to="/home">
          <BevelButton>Close</BevelButton>
        </Link>
      </div>
    </PosChrome>
  )
}

export function MessagePage() {
  const messages = usePosStore((s) => s.messages)
  const addMessage = usePosStore((s) => s.addMessage)
  const deleteMessage = usePosStore((s) => s.deleteMessage)
  const staff = usePosStore((s) => s.currentStaff)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [selected, setSelected] = useState<string | null>(null)

  return (
    <PosChrome title="Message">
      <div className="table-scroll max-h-[300px] mb-3">
        <table className="w-full text-xs text-left">
          <thead className="bg-sand sticky top-0">
            <tr>
              <th className="p-2">No</th>
              <th className="p-2">Sender</th>
              <th className="p-2">Title</th>
              <th className="p-2">Date</th>
            </tr>
          </thead>
          <tbody>
            {messages.map((m, i) => (
              <tr
                key={m.id}
                className={`border-t cursor-pointer ${selected === m.id ? 'bg-yellow-200' : ''}`}
                onClick={() => setSelected(m.id)}
              >
                <td className="p-2">{i + 1}</td>
                <td className="p-2">{m.sender}</td>
                <td className="p-2">{m.title}</td>
                <td className="p-2">{formatDate(m.date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Panel title="Create">
        <input
          className="mb-2 w-full rounded border bg-cream px-2 py-1.5 text-sm"
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <textarea
          className="mb-2 w-full rounded border bg-cream px-2 py-1.5 text-sm"
          placeholder="Body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <div className="flex gap-2">
          <BevelButton
            variant="cognac"
            onClick={() => {
              if (!title.trim()) return
              addMessage({
                sender: staff?.name ?? 'Staff',
                title,
                body,
                date: todayISO(),
              })
              setTitle('')
              setBody('')
            }}
          >
            Create
          </BevelButton>
          <BevelButton disabled={!selected} onClick={() => selected && deleteMessage(selected)}>
            Delete
          </BevelButton>
          <Link to="/home">
            <BevelButton>Close</BevelButton>
          </Link>
        </div>
      </Panel>
    </PosChrome>
  )
}

const MGMT_TILES = [
  'Closing',
  'Inventory',
  'Manager',
  'Petty Cash',
  'Sales Item Inventory',
  'Report',
  'Route',
  'Schedule',
  'Setup',
  'Statement',
  'Supplies',
  'Utility',
]

export function ManagementPage() {
  const [view, setView] = useState<string | null>(null)
  const petty = usePosStore((s) => s.pettyCash)
  const addPetty = usePosStore((s) => s.addPetty)
  const tickets = usePosStore((s) => s.tickets)
  const staff = usePosStore((s) => s.currentStaff)
  const nav = useNavigate()
  const [from, setFrom] = useState(todayISO())
  const [to, setTo] = useState(todayISO())
  const [ref, setRef] = useState('')
  const [amt, setAmt] = useState(0)

  const periodTickets = tickets.filter((t) => t.dropDate >= from && t.dropDate <= to)
  const revenue = periodTickets.reduce((s, t) => s + ticketTotals(t).total, 0)

  return (
    <PosChrome title="Management">
      <div className="mb-2 flex gap-2">
        <BevelButton active={!view || view === 'menu'} onClick={() => setView(null)}>
          Management
        </BevelButton>
        <Link to="/marketing">
          <BevelButton>Marketing</BevelButton>
        </Link>
        <div className="ml-auto flex gap-1">
          <Link to="/drop-pickup">
            <BevelButton>Drop & Pickup</BevelButton>
          </Link>
          <BevelButton onClick={() => nav('/home')}>Exit</BevelButton>
        </div>
      </div>

      {!view ? (
        <div className="grid grid-cols-4 gap-3">
          {MGMT_TILES.map((label, i) => (
            <button
              key={label}
              type="button"
              className="bevel aspect-square rounded-xl bg-gradient-to-b from-[#d9c9b0] to-[#c4ad8e] p-3 text-xs font-bold uppercase text-leather"
              onClick={() => {
                if (label === 'Schedule') nav('/schedule')
                else if (label === 'Supplies') nav('/supplies')
                else setView(label)
              }}
            >
              <div className="text-[10px] opacity-60">{String(i + 1).padStart(2, '0')}</div>
              {label}
            </button>
          ))}
        </div>
      ) : null}

      {view === 'Closing' ? (
        <Panel title="Closing Date">
          <div className="flex gap-3 text-xs">
            <label>
              From
              <input
                type="date"
                className="ml-2 rounded border bg-cream px-2 py-1"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              To
              <input
                type="date"
                className="ml-2 rounded border bg-cream px-2 py-1"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </div>
          <p className="mt-3 text-sm font-bold">
            Tickets: {periodTickets.length} · Revenue: ${money(revenue)}
          </p>
          <BevelButton className="mt-3" onClick={() => setView(null)}>
            Close
          </BevelButton>
        </Panel>
      ) : null}

      {view === 'Petty Cash' ? (
        <Panel title="Petty Cash">
          <div className="table-scroll max-h-48 mb-3">
            <table className="w-full text-xs text-left">
              <thead className="bg-sand">
                <tr>
                  <th className="p-1">Date</th>
                  <th className="p-1">Ref</th>
                  <th className="p-1">Amount</th>
                  <th className="p-1">Clerk</th>
                </tr>
              </thead>
              <tbody>
                {petty.map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className="p-1">{formatDate(p.date)}</td>
                    <td className="p-1">{p.reference}</td>
                    <td className="p-1">${money(p.amount)}</td>
                    <td className="p-1">{p.clerk}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2 text-xs">
            <input
              className="flex-1 rounded border bg-cream px-2 py-1"
              placeholder="Reference"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
            />
            <input
              type="number"
              className="w-28 rounded border bg-cream px-2 py-1"
              value={amt}
              onChange={(e) => setAmt(Number(e.target.value))}
            />
            <BevelButton
              variant="cognac"
              onClick={() => {
                addPetty({
                  date: todayISO(),
                  reference: ref || 'Entry',
                  amount: amt,
                  clerk: staff?.name ?? 'Staff',
                  type: amt < 0 ? 'expense' : 'receive',
                })
                setRef('')
                setAmt(0)
              }}
            >
              Add
            </BevelButton>
            <BevelButton onClick={() => setView(null)}>Close</BevelButton>
          </div>
        </Panel>
      ) : null}

      {view && !['Closing', 'Petty Cash'].includes(view) ? (
        <Panel title={view}>
          <p className="text-sm mb-3">
            {view === 'Report'
              ? 'Full ~50 ShoeMax reports: use GHL dashboards for Track B; local CSV export can be added later. Summary below uses live ticket data.'
              : `${view} module scaffold — wired for Nick's brand kit navigation.`}
          </p>
          {view === 'Report' ? (
            <p className="text-sm font-bold">Open tickets revenue (all time): ${money(revenue)}</p>
          ) : null}
          <BevelButton className="mt-3" onClick={() => setView(null)}>
            Back
          </BevelButton>
        </Panel>
      ) : null}
    </PosChrome>
  )
}

export function MarketingPage() {
  const customers = usePosStore((s) => s.customers)
  const tickets = usePosStore((s) => s.tickets)
  const valuable = [...customers].sort((a, b) => {
    const ra = tickets
      .filter((t) => t.customerId === a.id)
      .reduce((s, t) => s + ticketTotals(t).total, 0)
    const rb = tickets
      .filter((t) => t.customerId === b.id)
      .reduce((s, t) => s + ticketTotals(t).total, 0)
    return rb - ra
  })

  return (
    <PosChrome title="Marketing">
      <div className="grid grid-cols-3 gap-3 mb-3">
        {['Customer Lists', 'Mailing Labels', 'Letters', 'Coupons', 'Bag Tags', 'Employee ID'].map(
          (x) => (
            <div key={x} className="bevel rounded bg-sand p-4 text-xs font-bold uppercase text-center">
              {x}
            </div>
          ),
        )}
      </div>
      <Panel title="Most Valuable Customers">
        <div className="table-scroll max-h-64">
          <table className="w-full text-xs text-left">
            <tbody>
              {valuable.map((c) => (
                <tr key={c.id} className="border-t">
                  <td className="p-2">
                    {c.lastName}, {c.firstName}
                  </td>
                  <td className="p-2">{c.phone}</td>
                  <td className="p-2">{c.membershipTier}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Link to="/management">
        <BevelButton className="mt-3">Back to Management</BevelButton>
      </Link>
    </PosChrome>
  )
}

export function QuotePage() {
  const createCustomer = usePosStore((s) => s.createCustomer)
  const createTicket = usePosStore((s) => s.createTicket)
  const convertQuote = usePosStore((s) => s.convertQuote)
  const tickets = usePosStore((s) => s.tickets.filter((t) => t.status === 'quote'))
  const customers = usePosStore((s) => s.customers)
  const staff = usePosStore((s) => s.currentStaff)
  const [desc, setDesc] = useState('Custom dye estimate')
  const [price, setPrice] = useState(85)
  const nav = useNavigate()

  const makeQuote = () => {
    const c = createCustomer({
      firstName: 'Quote',
      lastName: `Guest-${Date.now().toString().slice(-4)}`,
      phone: '0000000000',
      email: '',
      address: '',
      city: 'Toronto',
      province: 'ON',
      postalCode: '',
      memo: 'Quote account',
      membershipTier: 'none',
      membershipId: '',
      shinesRemaining: 0,
      reconRemaining: 0,
      quoteOnly: true,
    })
    createTicket({
      customerId: c.id,
      quote: true,
      readyDate: addDaysISO(14),
      technician: staff?.name ?? '',
      lines: [
        {
          category: 'D',
          itemType: 'Custom',
          color: 'TBD',
          material: 'TBD',
          description: desc,
          qty: 1,
          price,
          notes: 'Quote',
        },
      ],
    })
  }

  return (
    <PosChrome title="Quote Account">
      <Panel title="New Quote (no permanent customer until accepted)">
        <div className="flex gap-2 text-xs mb-3">
          <input
            className="flex-1 rounded border bg-cream px-2 py-1.5"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <input
            type="number"
            className="w-28 rounded border bg-cream px-2 py-1.5"
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
          />
          <BevelButton variant="cognac" onClick={makeQuote}>
            Create Quote
          </BevelButton>
        </div>
      </Panel>
      <Panel title="Open Quotes" className="mt-3">
        <div className="table-scroll max-h-64">
          <table className="w-full text-xs text-left">
            <tbody>
              {tickets.map((t) => {
                const c = customers.find((x) => x.id === t.customerId)
                return (
                  <tr key={t.id} className="border-t">
                    <td className="p-2">{t.ticketNo}</td>
                    <td className="p-2">{t.lines[0]?.description}</td>
                    <td className="p-2">${money(ticketTotals(t).total)}</td>
                    <td className="p-2">
                      <BevelButton
                        variant="cognac"
                        onClick={() => {
                          if (!c) return
                          // Promote quote guest to real-looking customer
                          usePosStore.getState().updateCustomer(c.id, {
                            firstName: 'Accepted',
                            lastName: 'Customer',
                            phone: '4165550000',
                            quoteOnly: false,
                          })
                          convertQuote(t.id, c.id)
                          alert('Quote converted to live ticket')
                        }}
                      >
                        Accept → Account
                      </BevelButton>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <BevelButton className="mt-3" onClick={() => nav('/home')}>
        Close
      </BevelButton>
    </PosChrome>
  )
}

export function InstantPage() {
  return <Navigate to="/quick-drop" replace />
}

export function SuppliesPage() {
  const vendors = usePosStore((s) => s.vendors)
  const products = usePosStore((s) => s.products)
  const pos = usePosStore((s) => s.purchaseOrders)
  const transfers = usePosStore((s) => s.transfers)
  const createPO = usePosStore((s) => s.createPO)
  const receivePO = usePosStore((s) => s.receivePO)
  const createTransfer = usePosStore((s) => s.createTransfer)
  const storeId = usePosStore((s) => s.storeId)
  const [vendorId, setVendorId] = useState(vendors[0]?.id ?? '')
  const [productId, setProductId] = useState(products[0]?.id ?? '')
  const [qty, setQty] = useState(6)

  return (
    <PosChrome title="Supplies / Warehouse">
      <div className="grid grid-cols-2 gap-3">
        <Panel title="Purchase Orders">
          <div className="flex flex-wrap gap-2 text-xs mb-2">
            <select
              className="rounded border bg-cream px-2 py-1"
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
            <select
              className="rounded border bg-cream px-2 py-1"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
            >
              {products.slice(0, 30).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              className="w-16 rounded border bg-cream px-2 py-1"
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
            />
            <BevelButton
              variant="cognac"
              onClick={() => {
                const p = products.find((x) => x.id === productId)
                if (!p) return
                createPO(vendorId, [{ productId, qty, cost: p.cost }])
              }}
            >
              Send PO
            </BevelButton>
          </div>
          <div className="table-scroll max-h-48">
            <table className="w-full text-xs text-left">
              <tbody>
                {pos.map((po) => (
                  <tr key={po.id} className="border-t">
                    <td className="p-1">{po.id.slice(-6)}</td>
                    <td className="p-1 uppercase">{po.status}</td>
                    <td className="p-1">
                      {po.status !== 'received' ? (
                        <BevelButton onClick={() => receivePO(po.id)}>Receive</BevelButton>
                      ) : (
                        'OK'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Store Transfer">
          <p className="text-xs mb-2">From {storeId} → other store</p>
          <BevelButton
            variant="cognac"
            onClick={() =>
              createTransfer({
                fromStore: storeId,
                toStore: storeId === 'nicks' ? 'novelty' : 'nicks',
                productId,
                qty: 2,
              })
            }
          >
            Transfer 2 units
          </BevelButton>
          <div className="table-scroll max-h-48 mt-2">
            <table className="w-full text-xs text-left">
              <tbody>
                {transfers.map((t) => (
                  <tr key={t.id} className="border-t">
                    <td className="p-1">
                      {t.fromStore} → {t.toStore}
                    </td>
                    <td className="p-1">qty {t.qty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <Link to="/home">
        <BevelButton className="mt-3">Close</BevelButton>
      </Link>
    </PosChrome>
  )
}

export function ShippingPage() {
  const tickets = usePosStore((s) => s.tickets.filter((t) => t.status === 'ready' || t.status === 'open'))
  const shipments = usePosStore((s) => s.shipments)
  const createShipment = usePosStore((s) => s.createShipment)
  const [ticketId, setTicketId] = useState(tickets[0]?.id ?? '')
  const [weight, setWeight] = useState(2.5)

  return (
    <PosChrome title="UPS Shipping">
      <Panel title="Create Label (demo rate estimate)">
        <div className="flex flex-wrap gap-2 text-xs mb-3">
          <select
            className="rounded border bg-cream px-2 py-1"
            value={ticketId}
            onChange={(e) => setTicketId(e.target.value)}
          >
            {tickets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.ticketNo}
              </option>
            ))}
          </select>
          <label>
            Weight (lb)
            <input
              type="number"
              step="0.1"
              className="ml-1 w-20 rounded border bg-cream px-2 py-1"
              value={weight}
              onChange={(e) => setWeight(Number(e.target.value))}
            />
          </label>
          <BevelButton
            variant="cognac"
            onClick={() => {
              if (!ticketId) return
              const sh = createShipment(ticketId, weight)
              alert(`UPS ${sh.trackingNo} · $${money(sh.rate)}`)
            }}
          >
            Get Rate + Label
          </BevelButton>
        </div>
      </Panel>
      <Panel title="Shipments" className="mt-3">
        <div className="table-scroll max-h-64">
          <table className="w-full text-xs text-left">
            <thead className="bg-sand">
              <tr>
                <th className="p-1">Tracking</th>
                <th className="p-1">Weight</th>
                <th className="p-1">Rate</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((s) => (
                <tr key={s.id} className="border-t">
                  <td className="p-1 font-mono">{s.trackingNo}</td>
                  <td className="p-1">{s.weightLbs} lb</td>
                  <td className="p-1">${money(s.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Link to="/home">
        <BevelButton className="mt-3">Close</BevelButton>
      </Link>
    </PosChrome>
  )
}
