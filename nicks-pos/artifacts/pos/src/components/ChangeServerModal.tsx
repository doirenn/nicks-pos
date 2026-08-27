import React, { useState } from 'react';
import { NumericKeypad } from './NumericKeypad';

type Step = 'select' | 'edit' | 'pin' | 'done';

interface ServerSlot {
  id: number;           // 01–06
  label: string;
  host: string;
  status: 'active' | 'saved' | 'unavailable';
}

const DEFAULT_SLOTS: ServerSlot[] = [
  { id: 1, label: 'LOCALHOST', host: 'localhost:8080', status: 'active' },
  { id: 2, label: '',          host: '',               status: 'unavailable' },
  { id: 3, label: '',          host: '',               status: 'unavailable' },
  { id: 4, label: '',          host: '',               status: 'unavailable' },
  { id: 5, label: '',          host: '',               status: 'unavailable' },
  { id: 6, label: '',          host: '',               status: 'unavailable' },
];

interface Props { isOpen: boolean; onClose: () => void; }

export function ChangeServerModal({ isOpen, onClose }: Props) {
  const [slots,       setSlots]       = useState<ServerSlot[]>(DEFAULT_SLOTS);
  const [selected,    setSelected]    = useState<number>(1);   // slot id
  const [step,        setStep]        = useState<Step>('select');
  const [editLabel,   setEditLabel]   = useState('');
  const [editHost,    setEditHost]    = useState('');
  const [pin,         setPin]         = useState('');
  const [pinError,    setPinError]    = useState(false);
  const [pendingSlot, setPendingSlot] = useState<ServerSlot | null>(null);

  if (!isOpen) return null;

  const activeSlot  = slots.find(s => s.status === 'active')!;
  const selectedSlot = slots.find(s => s.id === selected)!;

  const handleClose = () => {
    setStep('select');
    setPin('');
    setPinError(false);
    setPendingSlot(null);
    onClose();
  };

  /* ── open edit form for a slot ── */
  const handleEdit = (slot: ServerSlot) => {
    setSelected(slot.id);
    setEditLabel(slot.label || `Server ${String(slot.id).padStart(2, '0')}`);
    setEditHost(slot.host || '');
    setStep('edit');
  };

  /* ── user clicked Change (or saved edit) — go to PIN ── */
  const handleRequestChange = () => {
    const target = slots.find(s => s.id === selected)!;
    if (target.status === 'active') return; // already active
    setPendingSlot(target);
    setPin('');
    setPinError(false);
    setStep('pin');
  };

  const handleSaveEdit = () => {
    if (!editHost.trim()) return;
    setSlots(prev => prev.map(s =>
      s.id === selected
        ? { ...s, label: editLabel.trim() || editHost.trim(), host: editHost.trim(), status: 'saved' }
        : s
    ));
    setStep('select');
  };

  /* ── PIN authorisation ── */
  const handlePinEnter = () => {
    if (pin === '2000') {
      // Switch active server
      if (pendingSlot) {
        setSlots(prev => prev.map(s => ({
          ...s,
          status: s.id === pendingSlot.id ? 'active' : s.status === 'active' ? 'saved' : s.status,
        })));
      }
      setStep('done');
    } else {
      setPinError(true);
      setPin('');
    }
  };

  const numId = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-bff-nav/50 backdrop-blur-sm p-6">
      <div
        className="bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-bff-border"
        style={{ width: 520, maxHeight: '90vh' }}
      >

        {/* ── TITLE BAR ── */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-bff-nav shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="text-lg">🌐</span>
            <span className="text-white font-bold text-sm">Change Server</span>
          </div>
          <button onClick={handleClose}
            className="w-6 h-6 flex items-center justify-center rounded text-white/70 hover:text-white hover:bg-white/20 text-xs font-black transition-colors">✕</button>
        </div>

        {/* ── SELECT STEP ── */}
        {step === 'select' && (
          <>
            {/* Header band — green background + current server label matching reference */}
            <div className="px-5 py-4 bg-emerald-800 shrink-0">
              <p className="text-white text-sm font-semibold">Please select a database server.</p>
              <p className="text-bff-accent font-black text-base mt-0.5">
                Current Server — {activeSlot.label}
              </p>
            </div>

            {/* 3 × 2 server grid */}
            <div className="grid grid-cols-3 gap-3 p-5 bg-emerald-900/10">
              {slots.map(slot => {
                const isActive   = slot.status === 'active';
                const isSelected = selected === slot.id;
                const isSaved    = slot.status === 'saved';
                const isUnavail  = slot.status === 'unavailable';

                return (
                  <button
                    key={slot.id}
                    onClick={() => !isUnavail && setSelected(slot.id)}
                    onDoubleClick={() => handleEdit(slot)}
                    title={isUnavail ? 'Double-click to configure' : slot.host}
                    className={`
                      relative flex flex-col items-center justify-center gap-1
                      rounded-xl border-2 h-24 transition-all
                      ${isActive
                        ? 'border-bff-accent bg-bff-nav text-bff-accent cursor-default'
                        : isSaved && isSelected
                          ? 'border-bff-accent bg-bff-accent/10 text-bff-nav cursor-pointer hover:bg-bff-accent/20'
                          : isSaved
                            ? 'border-bff-border bg-white text-bff-text cursor-pointer hover:border-bff-accent'
                            : 'border-bff-border/40 bg-bff-surface-2/60 text-bff-muted/60 cursor-default'
                      }
                    `}
                  >
                    {/* Slot number */}
                    <span className="absolute top-2 left-2.5 text-[10px] font-black font-mono opacity-50">{numId(slot.id)}</span>

                    {/* Active checkmark */}
                    {isActive && (
                      <span className="absolute top-2 right-2.5 w-4 h-4 bg-green-400 rounded-full flex items-center justify-center text-[9px] text-white font-black">✓</span>
                    )}

                    {/* Label */}
                    <span className={`font-black text-sm text-center px-2 leading-tight
                      ${isActive ? 'text-bff-accent' : isUnavail ? 'text-bff-muted/50' : 'text-bff-text'}`}>
                      {isUnavail ? 'Unavailable' : slot.label}
                    </span>

                    {isSaved && (
                      <span className="text-[10px] text-bff-muted font-mono truncate px-2">{slot.host}</span>
                    )}

                    {isUnavail && (
                      <span className="text-[9px] text-bff-muted/40 mt-0.5">dbl-click to configure</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Footer — Close (red) | Edit | Change (icon) matching reference */}
            <div className="flex items-center justify-between px-5 py-4 border-t border-bff-border bg-bff-surface-2 shrink-0">
              {/* Close */}
              <button onClick={handleClose} className="flex flex-col items-center gap-1.5 group w-16">
                <span className="w-11 h-11 rounded-full bg-red-500 flex items-center justify-center text-white text-lg shadow-md group-hover:bg-red-600 transition-colors group-active:scale-95">✕</span>
                <span className="text-xs font-bold text-bff-text">Close</span>
              </button>

              {/* Edit selected slot */}
              <button
                onClick={() => handleEdit(selectedSlot)}
                className="flex flex-col items-center gap-1.5 group w-16"
              >
                <span className="w-11 h-11 rounded-full bg-bff-surface-2 border-2 border-bff-border flex items-center justify-center text-lg shadow group-hover:border-bff-accent group-active:scale-95 transition-all">✏️</span>
                <span className="text-xs font-bold text-bff-text">Edit</span>
              </button>

              {/* Change server */}
              <button
                onClick={handleRequestChange}
                disabled={selectedSlot.status === 'active' || selectedSlot.status === 'unavailable'}
                className="flex flex-col items-center gap-1.5 group w-16 disabled:opacity-35"
              >
                <span className="w-11 h-11 rounded-full bg-bff-surface-2 border-2 border-bff-border flex items-center justify-center text-lg shadow group-hover:border-bff-accent group-active:scale-95 group-disabled:cursor-not-allowed transition-all">🔃</span>
                <span className="text-xs font-bold text-bff-text">Change</span>
              </button>
            </div>
          </>
        )}

        {/* ── EDIT STEP ── */}
        {step === 'edit' && (
          <div className="flex-1 flex flex-col gap-5 p-6">
            <div className="text-center">
              <div className="text-3xl mb-1">✏️</div>
              <h3 className="font-bold text-bff-text">Configure Server {numId(selected)}</h3>
              <p className="text-xs text-bff-muted mt-0.5">Enter the server address to save this slot</p>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-bff-muted uppercase tracking-widest mb-1.5">Display Label</label>
                <input
                  type="text"
                  value={editLabel}
                  onChange={e => setEditLabel(e.target.value)}
                  placeholder="e.g. OFFICE SERVER"
                  className="w-full rounded-xl border-2 border-bff-border px-4 py-2.5 text-sm font-bold outline-none focus:border-bff-accent bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-bff-muted uppercase tracking-widest mb-1.5">Host Address</label>
                <input
                  type="text"
                  value={editHost}
                  onChange={e => setEditHost(e.target.value)}
                  placeholder="e.g. 192.168.1.100:8080"
                  className="w-full rounded-xl border-2 border-bff-border px-4 py-2.5 text-sm font-mono outline-none focus:border-bff-accent bg-white"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-auto">
              <button onClick={() => setStep('select')} className="flex-1 btn-secondary py-2.5 border border-bff-border">← Cancel</button>
              <button
                onClick={handleSaveEdit}
                disabled={!editHost.trim()}
                className="flex-1 btn-primary py-2.5 disabled:opacity-40"
              >Save Slot</button>
            </div>
          </div>
        )}

        {/* ── PIN STEP ── */}
        {step === 'pin' && (
          <div className="flex-1 flex flex-col items-center gap-5 px-8 py-6">
            <div className="text-center">
              <div className="text-4xl mb-2">🔒</div>
              <h3 className="font-bold text-bff-text">Manager PIN Required</h3>
              <p className="text-sm text-bff-muted mt-1">
                Switching to <strong>{pendingSlot?.label}</strong> requires authorisation
              </p>
            </div>

            <div className={`rounded-xl px-8 py-3 text-2xl tracking-[0.5rem] font-bold min-w-[12rem] text-center border-2 transition-colors
              ${pinError ? 'bg-red-50 border-red-300 text-red-600' : 'bg-bff-surface-2 border-bff-border text-bff-text'}`}>
              {pin.replace(/./g, '●') || <span className="text-bff-border text-xl">····</span>}
            </div>
            {pinError && <p className="text-red-600 text-sm font-semibold -mt-3">Incorrect PIN — try again</p>}

            <NumericKeypad value={pin} onChange={p => { setPin(p); setPinError(false); }} onEnter={handlePinEnter} />

            <div className="flex gap-3 w-full mt-2">
              <button onClick={() => setStep('select')} className="flex-1 btn-secondary py-2.5 border border-bff-border">← Back</button>
              <button onClick={handlePinEnter} disabled={pin.length < 4} className="flex-1 btn-primary py-2.5 disabled:opacity-40">Authorise</button>
            </div>
          </div>
        )}

        {/* ── DONE STEP ── */}
        {step === 'done' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-5 px-8 py-10 text-center">
            <div className="w-16 h-16 bg-green-100 border-2 border-green-300 rounded-full flex items-center justify-center text-3xl">✓</div>
            <div>
              <h3 className="font-bold text-bff-text text-lg">Server Changed</h3>
              <p className="text-sm text-bff-muted mt-1">
                Now connected to <strong className="text-bff-nav font-mono">{slots.find(s => s.status === 'active')?.host}</strong>
              </p>
              <p className="text-xs text-bff-muted mt-2">Restart the application to apply the new connection.</p>
            </div>
            <button onClick={handleClose} className="btn-primary px-10 py-2.5">Close</button>
          </div>
        )}

      </div>
    </div>
  );
}
