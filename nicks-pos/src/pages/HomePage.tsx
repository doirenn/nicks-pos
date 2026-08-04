import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BevelButton, PosChrome } from '../components/PosChrome'
import { usePosStore } from '../store/posStore'

const TILES = [
  { to: '/drop-pickup', label: 'Drop & Pickup', icon: '⇅' },
  { to: '/management', label: 'Management', icon: '📒' },
  { to: '/sales', label: 'Sales Item', icon: '🏷️' },
  { to: '/operations', label: 'Operations', icon: '🔧' },
  { to: '/ticket-search', label: 'Ticket Search', icon: '🔍' },
  { to: '#', label: 'Assembly', icon: '🗄️', disabled: true },
  { to: '/racking', label: 'Racking', icon: '📦' },
  { to: '/login', label: 'Exit', icon: '🚪', exit: true },
]

export function HomePage() {
  const logout = usePosStore((s) => s.logout)
  const setStore = usePosStore((s) => s.setStore)
  const storeId = usePosStore((s) => s.storeId)
  const nav = useNavigate()
  const [now, setNow] = useState(new Date())
  const [exitOpen, setExitOpen] = useState(false)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const clock = now.toLocaleString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
  })

  return (
    <PosChrome showHome={false}>
      <div className="flex items-center gap-3 mb-4">
        <div className="bevel rounded bg-sand/80 px-4 py-2 font-mono text-lg text-cognac font-bold">
          {clock}
        </div>
        <Link to="/schedule">
          <BevelButton>Schedule</BevelButton>
        </Link>
        <Link to="/message">
          <BevelButton>Message</BevelButton>
        </Link>
        <div className="ml-auto flex gap-2 items-center">
          <select
            value={storeId}
            onChange={(e) => setStore(e.target.value as 'nicks' | 'novelty')}
            className="rounded border border-leather/40 bg-cream px-2 py-1 text-xs font-bold"
          >
            <option value="nicks">Nick's</option>
            <option value="novelty">Novelty</option>
          </select>
          <Link to="/quote">
            <BevelButton>Quote</BevelButton>
          </Link>
          <Link to="/instant">
            <BevelButton>Instant Service</BevelButton>
          </Link>
          <Link to="/supplies">
            <BevelButton>Supplies</BevelButton>
          </Link>
          <Link to="/shipping">
            <BevelButton>UPS</BevelButton>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 px-6 py-4">
        {TILES.map((tile) => (
          <button
            key={tile.label}
            type="button"
            disabled={tile.disabled}
            onClick={() => {
              if (tile.exit) setExitOpen(true)
              else if (!tile.disabled) nav(tile.to)
            }}
            className={`bevel flex aspect-square flex-col items-center justify-center rounded-xl text-sm font-bold uppercase tracking-wide ${
              tile.disabled
                ? 'bg-sand/50 text-charcoal/40'
                : 'bg-gradient-to-b from-[#d9c9b0] to-[#c4ad8e] text-leather hover:from-[#e8d9c3]'
            }`}
          >
            <span className="mb-2 text-4xl">{tile.icon}</span>
            {tile.label}
          </button>
        ))}
      </div>

      {exitOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[320px] rounded border-2 border-leather bg-sand p-4">
            <p className="font-bold uppercase">Exit to login?</p>
            <div className="mt-4 flex justify-end gap-2">
              <BevelButton onClick={() => setExitOpen(false)}>Cancel</BevelButton>
              <BevelButton
                variant="cognac"
                onClick={() => {
                  logout()
                  nav('/login')
                }}
              >
                Exit
              </BevelButton>
            </div>
          </div>
        </div>
      ) : null}
    </PosChrome>
  )
}
