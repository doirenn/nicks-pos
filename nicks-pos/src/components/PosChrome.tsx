import { Link } from 'react-router-dom'
import { usePosStore } from '../store/posStore'

export function PosChrome({
  title,
  children,
  showHome = true,
}: {
  title?: string
  children: React.ReactNode
  showHome?: boolean
}) {
  const staff = usePosStore((s) => s.currentStaff)
  const storeId = usePosStore((s) => s.storeId)

  return (
    <div className="pos-shell no-print">
      <div className="pos-window">
        <header className="flex items-center justify-between bg-leather px-4 py-2 text-cream shrink-0">
          <div className="font-display text-xl tracking-widest font-bold">NICKS POS</div>
          <div className="text-sm font-semibold uppercase tracking-wide">
            {title ?? 'Terminal'}
            {title ? ' — ' : ''}
            User: {staff?.name ?? '—'} · {storeId === 'nicks' ? "Nick's" : 'Novelty'}
          </div>
          {showHome ? (
            <Link
              to="/home"
              className="bevel rounded bg-sand px-3 py-1.5 text-xs font-bold uppercase text-charcoal"
            >
              Home
            </Link>
          ) : (
            <span className="w-16" />
          )}
        </header>
        <div className="flex-1 min-h-0 overflow-auto p-3">{children}</div>
        <footer className="bg-leather py-1.5 text-center text-[11px] tracking-widest text-cream/80 shrink-0">
          NICKS POS
        </footer>
      </div>
    </div>
  )
}

export function BevelButton({
  children,
  onClick,
  active,
  variant = 'sand',
  className = '',
  disabled,
  type = 'button',
}: {
  children: React.ReactNode
  onClick?: () => void
  active?: boolean
  variant?: 'sand' | 'cognac' | 'dark'
  className?: string
  disabled?: boolean
  type?: 'button' | 'submit'
}) {
  const base =
    variant === 'cognac' || active
      ? 'bg-cognac text-cream'
      : variant === 'dark'
        ? 'bg-leather text-cream'
        : 'bg-sand text-charcoal'
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`bevel rounded px-3 py-2 text-xs font-bold uppercase tracking-wide disabled:opacity-40 ${base} ${className}`}
    >
      {children}
    </button>
  )
}

export function Panel({
  title,
  children,
  className = '',
}: {
  title?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`rounded border border-leather/30 bg-cream/40 ${className}`}>
      {title ? (
        <div className="bg-cognac px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-cream">
          {title}
        </div>
      ) : null}
      <div className="p-3">{children}</div>
    </section>
  )
}
