import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BevelButton, PosChrome } from '../components/PosChrome'
import { LabelsView, ReceiptView } from '../lib/print'
import { usePosStore } from '../store/posStore'

export function PrintPage() {
  const { ticketId } = useParams()
  const ticket = usePosStore((s) => s.tickets.find((t) => t.id === ticketId))
  const customer = usePosStore((s) => s.customers.find((c) => c.id === ticket?.customerId))
  const [mode, setMode] = useState<'receipt' | 'labels'>('receipt')
  const [copies, setCopies] = useState(2)
  const nav = useNavigate()

  if (!ticket) {
    return (
      <PosChrome title="Print">
        <p>Ticket not found</p>
        <BevelButton onClick={() => nav('/drop-pickup')}>Back</BevelButton>
      </PosChrome>
    )
  }

  const doPrint = () => {
    // Render copies of receipt via repeated print for demo
    for (let i = 0; i < (mode === 'receipt' ? copies : 1); i++) {
      window.print()
    }
  }

  return (
    <>
      <PosChrome title="Print Outputs">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <BevelButton active={mode === 'receipt'} onClick={() => setMode('receipt')}>
            Receipt
          </BevelButton>
          <BevelButton active={mode === 'labels'} onClick={() => setMode('labels')}>
            Barcode Labels
          </BevelButton>
          {mode === 'receipt' ? (
            <div className="flex items-center gap-1 text-xs font-bold">
              Copies
              <BevelButton onClick={() => setCopies((c) => Math.max(1, c - 1))}>-</BevelButton>
              <span className="px-2">{copies}</span>
              <BevelButton onClick={() => setCopies((c) => c + 1)}>+</BevelButton>
            </div>
          ) : null}
          <BevelButton variant="cognac" onClick={doPrint}>
            Print
          </BevelButton>
          <BevelButton onClick={() => nav('/drop-pickup')}>Done</BevelButton>
        </div>
        <div className="rounded border border-leather/30 bg-white p-4 max-h-[520px] overflow-auto">
          {mode === 'receipt' ? (
            <ReceiptView ticket={ticket} customer={customer} />
          ) : (
            <LabelsView ticket={ticket} />
          )}
        </div>
      </PosChrome>
      {mode === 'receipt' ? (
        <ReceiptView ticket={ticket} customer={customer} />
      ) : (
        <LabelsView ticket={ticket} />
      )}
    </>
  )
}
