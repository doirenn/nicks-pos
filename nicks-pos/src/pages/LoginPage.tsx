import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BevelButton } from '../components/PosChrome'
import { usePosStore } from '../store/posStore'

export function LoginPage() {
  const staff = usePosStore((s) => s.staff)
  const login = usePosStore((s) => s.login)
  const [selected, setSelected] = useState(staff[0]?.id ?? '')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [modal, setModal] = useState<'exit' | 'off' | 'pw' | null>(null)
  const nav = useNavigate()

  const press = (k: string) => {
    if (k === 'C') setPin('')
    else if (k === 'B') setPin((p) => p.slice(0, -1))
    else if (pin.length < 8) setPin((p) => p + k)
  }

  const submit = () => {
    if (login(selected, pin)) {
      nav('/home')
    } else {
      setError('Invalid password')
      setPin('')
    }
  }

  return (
    <div className="pos-shell">
      <div className="pos-window max-w-[820px]">
        <header className="bg-leather px-4 py-2 text-center font-display text-2xl tracking-widest text-cream font-bold">
          NICKS POS
        </header>
        <div className="grid grid-cols-[1fr_160px] gap-3 p-4 flex-1">
          <div>
            <div className="bg-cognac px-3 py-2 text-sm font-bold uppercase text-cream">
              User Login
            </div>
            <div className="mt-2 space-y-1">
              {staff.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setSelected(u.id)}
                  className={`bevel flex w-full items-center rounded px-3 py-3 text-left text-sm font-semibold ${
                    selected === u.id ? 'bg-cognac text-cream' : 'bg-sand text-charcoal'
                  }`}
                >
                  <span className="mr-2 h-8 w-1 bg-[#6b3fa0]" />
                  {u.name}
                </button>
              ))}
            </div>
            <div className="mt-4">
              <div className="mb-1 text-xs font-bold uppercase text-cream bg-leather inline-block px-2 py-1 rounded">
                Enter Password
              </div>
              <input
                type="password"
                value={pin}
                readOnly
                className="mt-1 w-full rounded border border-leather/40 bg-cream px-3 py-2 tracking-[0.4em]"
              />
              {error ? <p className="mt-1 text-xs text-red-800">{error}</p> : null}
              <div className="mt-2 grid grid-cols-3 gap-1.5 max-w-[220px]">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'B'].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => press(k === 'B' ? 'B' : k)}
                    className="bevel rounded bg-sand py-3 text-lg font-bold text-charcoal"
                  >
                    {k === 'B' ? '⌫' : k === 'C' ? 'CLR' : k}
                  </button>
                ))}
              </div>
              <BevelButton className="mt-3 w-full py-3" variant="cognac" onClick={submit}>
                Login
              </BevelButton>
            </div>
          </div>
          <div className="flex flex-col gap-2 pt-8">
            <BevelButton onClick={() => setModal('exit')}>Exit Program</BevelButton>
            <BevelButton onClick={() => setModal('off')}>Turn Off</BevelButton>
            <BevelButton onClick={() => setModal('pw')}>Change Password</BevelButton>
          </div>
        </div>
        <footer className="bg-leather py-1.5 text-center text-[11px] tracking-widest text-cream/80">
          NICKS POS
        </footer>
      </div>

      {modal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[360px] rounded border-2 border-leather bg-sand p-4">
            <h3 className="font-bold uppercase text-charcoal">
              {modal === 'pw' ? 'Change Password' : modal === 'exit' ? 'Exit Program' : 'Turn Off'}
            </h3>
            <p className="mt-2 text-sm text-charcoal/80">
              {modal === 'pw'
                ? 'Demo only — PINs are managed in Operations later.'
                : 'Confirm this action?'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <BevelButton onClick={() => setModal(null)}>Cancel</BevelButton>
              <BevelButton variant="cognac" onClick={() => setModal(null)}>
                OK
              </BevelButton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
