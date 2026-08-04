import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BevelButton, Panel, PosChrome } from '../components/PosChrome'
import { usePosStore } from '../store/posStore'

export function NewCustomerPage() {
  const [params] = useSearchParams()
  const editing = params.get('edit') === '1'
  const selectedId = usePosStore((s) => s.selectedCustomerId)
  const customers = usePosStore((s) => s.customers)
  const createCustomer = usePosStore((s) => s.createCustomer)
  const updateCustomer = usePosStore((s) => s.updateCustomer)
  const existing = useMemo(
    () => (editing ? customers.find((c) => c.id === selectedId) : undefined),
    [editing, customers, selectedId],
  )
  const nav = useNavigate()

  const [form, setForm] = useState({
    firstName: existing?.firstName ?? '',
    lastName: existing?.lastName ?? '',
    phone: existing?.phone ?? '',
    email: existing?.email ?? '',
    address: existing?.address ?? '',
    city: existing?.city ?? 'Toronto',
    province: existing?.province ?? 'ON',
    postalCode: existing?.postalCode ?? '',
    memo: existing?.memo ?? '',
    membershipTier: existing?.membershipTier ?? ('none' as const),
    membershipId: existing?.membershipId ?? '',
    shinesRemaining: existing?.shinesRemaining ?? 0,
    reconRemaining: existing?.reconRemaining ?? 0,
    quoteOnly: existing?.quoteOnly ?? false,
  })

  const set = (k: string, v: string | number | boolean) => setForm((f) => ({ ...f, [k]: v }))

  const save = () => {
    if (!form.firstName || !form.lastName || !form.phone) {
      alert('First name, last name, and phone are required')
      return
    }
    if (editing && existing) {
      updateCustomer(existing.id, form)
    } else {
      createCustomer(form)
    }
    nav('/drop-pickup')
  }

  return (
    <PosChrome title={editing ? 'Edit Customer' : 'New Customer'}>
      <Panel>
        <div className="grid grid-cols-2 gap-3 text-sm">
          {(
            [
              ['firstName', 'First Name'],
              ['lastName', 'Last Name'],
              ['phone', 'Phone'],
              ['email', 'Email'],
              ['address', 'Address'],
              ['city', 'City'],
              ['province', 'Province'],
              ['postalCode', 'Postal Code'],
              ['membershipId', 'Membership ID'],
              ['memo', 'Memo'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block text-xs font-bold uppercase">
              {label}
              <input
                className="mt-1 w-full rounded border border-leather/40 bg-cream px-2 py-1.5 font-normal normal-case"
                value={String(form[key])}
                onChange={(e) => set(key, e.target.value)}
              />
            </label>
          ))}
          <label className="block text-xs font-bold uppercase">
            Membership Tier
            <select
              className="mt-1 w-full rounded border border-leather/40 bg-cream px-2 py-1.5 font-normal normal-case"
              value={form.membershipTier}
              onChange={(e) => set('membershipTier', e.target.value)}
            >
              <option value="none">None</option>
              <option value="silver">Silver</option>
              <option value="gold">Gold</option>
            </select>
          </label>
          <label className="block text-xs font-bold uppercase">
            Shines Remaining
            <input
              type="number"
              className="mt-1 w-full rounded border border-leather/40 bg-cream px-2 py-1.5 font-normal normal-case"
              value={form.shinesRemaining}
              onChange={(e) => set('shinesRemaining', Number(e.target.value))}
            />
          </label>
          <label className="block text-xs font-bold uppercase">
            Recon Remaining
            <input
              type="number"
              className="mt-1 w-full rounded border border-leather/40 bg-cream px-2 py-1.5 font-normal normal-case"
              value={form.reconRemaining}
              onChange={(e) => set('reconRemaining', Number(e.target.value))}
            />
          </label>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <BevelButton onClick={() => nav('/drop-pickup')}>Cancel</BevelButton>
          <BevelButton variant="cognac" onClick={save}>
            Save Customer
          </BevelButton>
        </div>
      </Panel>
    </PosChrome>
  )
}
