import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BevelButton, Panel, PosChrome } from '../components/PosChrome'
import { money, taxOn, ticketSubtotal } from '../lib/money'
import { addDaysISO, todayISO } from '../lib/tickets'
import { usePosStore } from '../store/posStore'
import type { ServiceCode, TicketLine } from '../types'

type DraftLine = Omit<TicketLine, 'id'>

export function NewOrderPage() {
  const customerId = usePosStore((s) => s.selectedCustomerId)
  const customer = usePosStore((s) => s.customers.find((c) => c.id === customerId))
  const createTicket = usePosStore((s) => s.createTicket)
  const applyMembershipCredit = usePosStore((s) => s.applyMembershipCredit)
  const staff = usePosStore((s) => s.currentStaff)
  const nav = useNavigate()

  const [itemType, setItemType] = useState("Men's Dress")
  const [color, setColor] = useState('Black')
  const [material, setMaterial] = useState('Leather')
  const [category, setCategory] = useState<ServiceCode>('D')
  const [description, setDescription] = useState('Clean & Polish')
  const [price, setPrice] = useState(35)
  const [useCredit, setUseCredit] = useState(false)
  const [readyDate, setReadyDate] = useState(addDaysISO(7))
  const [prepay, setPrepay] = useState(0)
  const [lines, setLines] = useState<DraftLine[]>([])

  if (!customer) {
    return (
      <PosChrome title="New Order">
        <p className="text-sm">Select a customer first.</p>
        <BevelButton className="mt-3" onClick={() => nav('/drop-pickup')}>
          Back
        </BevelButton>
      </PosChrome>
    )
  }

  const addLine = () => {
    let linePrice = price
    if (useCredit && category === 'S') {
      const ok = applyMembershipCredit(customer.id, 'shine')
      if (ok) linePrice = 0
      else alert('No shine credits remaining')
    }
    setLines((prev) => [
      ...prev,
      {
        category,
        itemType,
        color,
        material,
        description,
        qty: 1,
        price: linePrice,
        notes: '',
      },
    ])
  }

  const sub = ticketSubtotal(lines)
  const tax = taxOn(sub)
  const total = Math.round((sub + tax) * 100) / 100

  const register = () => {
    if (!lines.length) {
      alert('Add at least one item')
      return
    }
    const ticket = createTicket({
      customerId: customer.id,
      lines,
      readyDate,
      technician: staff?.name ?? '',
      prepay: prepay > 0 ? Math.min(prepay, total) : 0,
    })
    nav(`/print/${ticket.id}`)
  }

  return (
    <PosChrome title="New Order">
      <div className="grid grid-cols-[1.4fr_1fr] gap-3">
        <Panel title="Job Entry">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="font-bold uppercase">
              Item Type
              <select
                className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
                value={itemType}
                onChange={(e) => setItemType(e.target.value)}
              >
                {["Men's Dress", "Women's Heel", 'Boot', 'Sneaker', 'Bag'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="font-bold uppercase">
              Color
              <input
                className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </label>
            <label className="font-bold uppercase">
              Material
              <input
                className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
              />
            </label>
            <label className="font-bold uppercase">
              Service
              <select
                className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
                value={category}
                onChange={(e) => setCategory(e.target.value as ServiceCode)}
              >
                <option value="R">R — Repair</option>
                <option value="A">A — Alteration</option>
                <option value="S">S — Shine</option>
                <option value="D">D — Cleaning</option>
              </select>
            </label>
            <label className="col-span-2 font-bold uppercase">
              Job Description
              <input
                className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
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
            <label className="flex items-end gap-2 pb-1 text-xs font-semibold normal-case">
              <input
                type="checkbox"
                checked={useCredit}
                onChange={(e) => setUseCredit(e.target.checked)}
              />
              Use shine membership credit
            </label>
          </div>
          <BevelButton className="mt-3" variant="cognac" onClick={addLine}>
            Add Item
          </BevelButton>
          <div className="table-scroll mt-3">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-sand">
                  <th className="p-1">Cat</th>
                  <th className="p-1">Item</th>
                  <th className="p-1">Price</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i} className="border-t">
                    <td className="p-1 font-bold">{l.category}</td>
                    <td className="p-1">
                      {l.itemType} / {l.color} — {l.description}
                    </td>
                    <td className="p-1">{money(l.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Register">
          <div className="text-xs space-y-1 mb-3">
            <div className="font-bold">
              {customer.lastName}, {customer.firstName}
            </div>
            <div>{customer.phone}</div>
            <div>
              Shines: {customer.shinesRemaining} · Recon: {customer.reconRemaining}
            </div>
            <label className="block font-bold uppercase mt-2">
              Ready Date
              <input
                type="date"
                className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
                value={readyDate}
                min={todayISO()}
                onChange={(e) => setReadyDate(e.target.value)}
              />
            </label>
            <label className="block font-bold uppercase mt-2">
              Prepay Amount
              <input
                type="number"
                className="mt-1 w-full rounded border bg-cream px-2 py-1.5 font-normal normal-case"
                value={prepay}
                onChange={(e) => setPrepay(Number(e.target.value))}
              />
            </label>
          </div>
          <div className="text-sm font-semibold space-y-1">
            <div>Subtotal: ${money(sub)}</div>
            <div>HST: ${money(tax)}</div>
            <div className="text-cognac text-lg">Total: ${money(total)}</div>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <BevelButton variant="cognac" onClick={register}>
              Register Order & Print
            </BevelButton>
            <BevelButton onClick={() => nav('/drop-pickup')}>Cancel</BevelButton>
          </div>
        </Panel>
      </div>
    </PosChrome>
  )
}
