import React, { useState } from 'react';
import { NumericKeypad } from './NumericKeypad';

type PurgeType = 'all' | 'tickets' | 'customers';
type Step = 'form' | 'pin' | 'confirm' | 'done';

const INACTIVE_OPTS = ['None', '1', '2', '3', '5', '7', '10'];

const TYPE_LABELS: Record<PurgeType, { icon: string; label: string; desc: string }> = {
  all:       { icon: '🗑️', label: 'All Data',          desc: 'Removes all closed tickets and inactive customer records before the selected date.' },
  tickets:   { icon: '🎫', label: 'Closed Tickets',    desc: 'Removes only closed/picked-up ticket records before the selected date. Customer accounts are kept.' },
  customers: { icon: '👤', label: 'Inactive Customers', desc: 'Removes customers with no activity within the selected inactivity period. Linked tickets are also removed.' },
};

// today minus one year as the default cutoff
const defaultDate = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  return d.toISOString().slice(0, 10);
};

interface Props { isOpen: boolean; onClose: () => void; }

export function PurgeModal({ isOpen, onClose }: Props) {
  const [purgeType,     setPurgeType]     = useState<PurgeType>('all');
  const [cutoffDate,    setCutoffDate]    = useState(defaultDate());
  const [inactiveYears, setInactiveYears] = useState('None');
  const [step,          setStep]          = useState<Step>('form');
  const [pin,           setPin]           = useState('');
  const [pinError,      setPinError]      = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    setStep('form');
    setPin('');
    setPinError(false);
    onClose();
  };

  const handleOk = () => {
    // Validate: need a cutoff date
    if (!cutoffDate) return;
    setStep('pin');
    setPin('');
    setPinError(false);
  };

  const handlePinEnter = () => {
    // Manager PIN: 2000 (default) — same as the rest of the system
    if (pin === '2000') {
      setPinError(false);
      setStep('confirm');
    } else {
      setPinError(true);
      setPin('');
    }
  };

  const handleConfirmPurge = () => {
    // In a real implementation this would call a DELETE /api/purge endpoint
    setStep('done');
  };

  const cutoffLabel = cutoffDate
    ? new Date(cutoffDate + 'T12:00:00').toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' })
    : '—';

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-bff-nav/50 backdrop-blur-sm p-6">
      <div
        className="bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-bff-border"
        style={{ width: 500, maxHeight: '90vh' }}
      >

        {/* ── TITLE BAR ── */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-bff-nav shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="text-lg">🗑️</span>
            <span className="text-white font-bold text-sm">Purge Data</span>
          </div>
          <button
            onClick={handleClose}
            className="w-6 h-6 flex items-center justify-center rounded text-white/70 hover:text-white hover:bg-white/20 text-xs font-black transition-colors"
          >✕</button>
        </div>

        {/* ── STEP: FORM ── */}
        {step === 'form' && (
          <>
            <div className="flex-1 p-6 flex flex-col gap-6">

              {/* Type selector — "All Data" | "Credit Card" style from reference */}
              <div>
                <div className="text-[10px] font-black text-bff-muted uppercase tracking-widest mb-3">Purge Type</div>
                <div className="flex gap-2">
                  {(Object.keys(TYPE_LABELS) as PurgeType[]).map(t => (
                    <button
                      key={t}
                      onClick={() => setPurgeType(t)}
                      className={`flex-1 py-2.5 px-3 rounded-xl font-bold text-sm border-2 transition-all
                        ${purgeType === t
                          ? 'border-bff-nav bg-bff-nav text-white'
                          : 'border-bff-border bg-bff-surface-2 text-bff-muted hover:border-bff-nav hover:text-bff-nav'}`}
                    >
                      {TYPE_LABELS[t].label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-bff-muted mt-2 leading-relaxed">{TYPE_LABELS[purgeType].desc}</p>
              </div>

              {/* Fields — "Purge data up to" + date, "Inactive customers last" + dropdown */}
              <div className="bg-bff-surface-2 rounded-2xl border border-bff-border p-5 flex flex-col gap-5">

                {/* Purge data up to [date] — matches reference layout exactly */}
                <div className="flex items-center justify-between gap-4">
                  <label className="text-sm font-bold text-bff-text whitespace-nowrap">Purge data up to</label>
                  <input
                    type="date"
                    value={cutoffDate}
                    onChange={e => setCutoffDate(e.target.value)}
                    max={new Date().toISOString().slice(0, 10)}
                    className="rounded-xl border-2 border-bff-border bg-white px-4 py-2 text-sm font-bold text-bff-text outline-none focus:border-bff-accent font-mono cursor-pointer"
                  />
                </div>

                {/* Inactive customers last [N] Year(s) — matches reference */}
                <div className="flex items-center justify-between gap-4">
                  <label className="text-sm font-bold text-bff-text whitespace-nowrap">Inactive customers last</label>
                  <div className="flex items-center gap-2">
                    <select
                      value={inactiveYears}
                      onChange={e => setInactiveYears(e.target.value)}
                      className="rounded-xl border-2 border-bff-border bg-white px-3 py-2 text-sm font-bold text-bff-text outline-none focus:border-bff-accent cursor-pointer"
                    >
                      {INACTIVE_OPTS.map(o => (
                        <option key={o} value={o}>{o === 'None' ? 'None Or' : o}</option>
                      ))}
                    </select>
                    <span className="text-sm font-semibold text-bff-muted">Year(s)</span>
                  </div>
                </div>
              </div>

              {/* Warning banner */}
              <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                <span className="text-xl shrink-0 mt-0.5">⚠️</span>
                <p className="text-xs text-red-700 font-medium leading-relaxed">
                  Purging permanently deletes records from the database. This action cannot be undone.
                  A manager PIN is required to proceed.
                </p>
              </div>
            </div>

            {/* Footer — Cancel (red) / OK (green) matching reference */}
            <div className="flex items-center justify-center gap-6 px-6 py-5 border-t border-bff-border bg-bff-surface-2 shrink-0">
              <button
                onClick={handleClose}
                className="flex flex-col items-center gap-1.5 w-20 group"
              >
                <span className="w-12 h-12 rounded-full bg-red-500 flex items-center justify-center text-white text-xl shadow-md group-hover:bg-red-600 transition-colors group-active:scale-95">✕</span>
                <span className="text-sm font-bold text-bff-text">Cancel</span>
              </button>
              <button
                onClick={handleOk}
                disabled={!cutoffDate}
                className="flex flex-col items-center gap-1.5 w-20 group disabled:opacity-40"
              >
                <span className="w-12 h-12 rounded-full bg-green-500 flex items-center justify-center text-white text-xl shadow-md group-hover:bg-green-600 transition-colors group-active:scale-95 group-disabled:cursor-not-allowed">●</span>
                <span className="text-sm font-bold text-bff-text">OK</span>
              </button>
            </div>
          </>
        )}

        {/* ── STEP: PIN ── */}
        {step === 'pin' && (
          <div className="flex-1 flex flex-col items-center gap-5 px-8 py-6">
            <div className="text-center">
              <div className="text-4xl mb-2">🔒</div>
              <h3 className="font-bold text-bff-text">Manager Authorisation Required</h3>
              <p className="text-sm text-bff-muted mt-1">Enter the manager PIN to authorise this purge</p>
            </div>

            {/* PIN display */}
            <div className={`rounded-xl px-8 py-3 text-2xl tracking-[0.5rem] font-bold min-w-[12rem] text-center border-2 transition-colors
              ${pinError
                ? 'bg-red-50 border-red-300 text-red-600'
                : 'bg-bff-surface-2 border-bff-border text-bff-text'}`}>
              {pin.replace(/./g, '●') || <span className="text-bff-border text-xl">····</span>}
            </div>
            {pinError && (
              <p className="text-red-600 text-sm font-semibold -mt-3">Incorrect PIN — try again</p>
            )}

            <NumericKeypad value={pin} onChange={p => { setPin(p); setPinError(false); }} onEnter={handlePinEnter} />

            <div className="flex gap-3 w-full mt-2">
              <button onClick={() => setStep('form')} className="flex-1 btn-secondary py-2.5 border border-bff-border">← Back</button>
              <button onClick={handlePinEnter} disabled={pin.length < 4} className="flex-1 btn-primary py-2.5 disabled:opacity-40">Authorise</button>
            </div>
          </div>
        )}

        {/* ── STEP: CONFIRM ── */}
        {step === 'confirm' && (
          <>
            <div className="flex-1 px-8 py-6 flex flex-col gap-5">
              <div className="text-center">
                <div className="text-4xl mb-2">⚠️</div>
                <h3 className="font-bold text-bff-text text-lg">Confirm Permanent Deletion</h3>
                <p className="text-sm text-bff-muted mt-1">This action cannot be undone</p>
              </div>

              {/* Summary of what will be purged */}
              <div className="bg-red-50 border border-red-200 rounded-2xl p-5 flex flex-col gap-3">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-bff-text">Purge type</span>
                  <span className="font-bold text-red-700">{TYPE_LABELS[purgeType].label}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-bff-text">Records before</span>
                  <span className="font-bold text-red-700 font-mono">{cutoffLabel}</span>
                </div>
                {inactiveYears !== 'None' && (
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-bff-text">Inactive threshold</span>
                    <span className="font-bold text-red-700">{inactiveYears} year(s)</span>
                  </div>
                )}
                <div className="border-t border-red-200 pt-3 text-xs text-red-700 font-medium">
                  All matching records will be permanently removed from the database.
                </div>
              </div>
            </div>

            <div className="flex gap-3 px-6 py-4 border-t border-bff-border bg-bff-surface-2 shrink-0">
              <button onClick={() => setStep('form')} className="flex-1 btn-secondary py-3 border border-bff-border">← Cancel</button>
              <button
                onClick={handleConfirmPurge}
                className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition-colors active:scale-95"
              >
                🗑️ Confirm Purge
              </button>
            </div>
          </>
        )}

        {/* ── STEP: DONE ── */}
        {step === 'done' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-5 px-8 py-8 text-center">
            <div className="w-16 h-16 bg-green-100 border-2 border-green-300 rounded-full flex items-center justify-center text-3xl">✓</div>
            <div>
              <h3 className="font-bold text-bff-text text-lg">Purge Complete</h3>
              <p className="text-sm text-bff-muted mt-1">
                {TYPE_LABELS[purgeType].label} records before <strong>{cutoffLabel}</strong> have been removed.
              </p>
            </div>
            <button onClick={handleClose} className="btn-primary px-10 py-2.5">Close</button>
          </div>
        )}

      </div>
    </div>
  );
}
