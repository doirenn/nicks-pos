import React, { useState } from 'react';

interface Printer {
  id: string;
  name: string;
  role?: 'receipt' | 'label' | null;
  status?: 'online' | 'offline' | 'system';
  system?: boolean; // system/virtual printers — cannot be assigned a role
}

const DEFAULT_PRINTERS: Printer[] = [
  { id: 'epson',   name: 'EPSON TM-T20 ReceiptE4',       role: 'receipt', status: 'online' },
  { id: 'zdesign', name: 'ZDesigner LP 2824 Plus (ZPL)',  role: 'label',   status: 'online' },
  { id: 'fax',     name: 'Fax',                           role: null,      status: 'system', system: true },
  { id: 'pdf',     name: 'Browser PDF Printer',           role: null,      status: 'system', system: true },
  { id: 'xps',     name: 'Microsoft XPS Document Writer', role: null,      status: 'system', system: true },
];

const ROLE_COLORS = {
  receipt: 'bg-green-100 text-green-700 border-green-300',
  label:   'bg-blue-100 text-blue-700 border-blue-300',
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function PrinterModal({ isOpen, onClose }: Props) {
  const [printers, setPrinters]       = useState<Printer[]>(DEFAULT_PRINTERS);
  const [selected, setSelected]       = useState<string | null>(null);
  const [assignPending, setAssignPending] = useState(false);
  const [showAddHelp, setShowAddHelp] = useState(false);

  if (!isOpen) return null;

  const selectedPrinter = printers.find(p => p.id === selected) ?? null;

  const assignRole = (role: 'receipt' | 'label') => {
    setPrinters(prev =>
      prev.map(p => ({
        ...p,
        role: p.id === selected
          ? (p.role === role ? null : role)   // toggle off if same role
          : p.role === role ? null : p.role,  // clear same role from others
      }))
    );
    setAssignPending(false);
  };

  /* Two columns — split printers evenly */
  const leftCol  = printers.filter((_, i) => i % 2 === 0);
  const rightCol = printers.filter((_, i) => i % 2 === 1);

  const PrinterTile = ({ printer }: { printer: Printer }) => {
    const isSelected = selected === printer.id;
    const roleLabel  = printer.role
      ? printer.role === 'receipt' ? '🖨️ Receipt' : '🏷️ Labels'
      : null;

    return (
      <button
        onClick={() => {
          setSelected(isSelected ? null : printer.id);
          setAssignPending(false);
        }}
        className={`
          w-full text-left px-4 py-3.5 rounded-xl border-2 transition-all
          flex items-center justify-between gap-3
          ${isSelected
            ? 'border-bff-accent bg-bff-accent/5 shadow-sm'
            : 'border-bff-border bg-bff-surface-2 hover:border-bff-accent/50 hover:bg-white'
          }
        `}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className={`text-lg shrink-0 ${printer.status === 'offline' ? 'grayscale opacity-40' : ''}`}>
            {printer.system ? '🔲' : printer.role === 'label' ? '🏷️' : '🖨️'}
          </span>
          <div className="min-w-0">
            <div className={`text-sm font-semibold leading-snug truncate ${isSelected ? 'text-bff-nav' : 'text-bff-text'}`}>
              {printer.name}
            </div>
            {printer.status && (
              <div className={`text-[10px] font-bold uppercase tracking-wide mt-0.5
                ${printer.status === 'online'  ? 'text-green-600'
                : printer.status === 'offline' ? 'text-red-400'
                : 'text-bff-muted'}`}
              >
                {printer.status}
              </div>
            )}
          </div>
        </div>
        {roleLabel && (
          <span className={`shrink-0 text-xs font-bold px-2 py-0.5 rounded-full border ${
            printer.role === 'receipt' ? ROLE_COLORS.receipt : ROLE_COLORS.label
          }`}>
            {roleLabel}
          </span>
        )}
      </button>
    );
  };

  return (
    /* ── backdrop ── */
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-bff-nav/50 backdrop-blur-sm p-6">
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col overflow-hidden border border-bff-border"
           style={{ maxHeight: '85vh' }}>

        {/* ── HEADER ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-bff-border shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🖨️</span>
            <h2 className="text-xl font-black text-bff-text">Printers</h2>
            <span className="text-xs text-bff-muted font-medium">
              {printers.filter(p => p.status === 'online').length} online
            </span>
          </div>
          {/* "Printers" badge — matches the green badge in the reference */}
          <span className="bg-bff-nav text-white text-sm font-bold px-5 py-2 rounded-xl">
            Printers
          </span>
        </div>

        {/* ── PRINTER GRID ── */}
        <div className="flex-1 overflow-y-auto p-6 min-h-0">
          <div className="grid grid-cols-2 gap-3">
            {/* Left column */}
            <div className="flex flex-col gap-3">
              {leftCol.map(p => <PrinterTile key={p.id} printer={p} />)}
            </div>
            {/* Right column */}
            <div className="flex flex-col gap-3">
              {rightCol.map(p => <PrinterTile key={p.id} printer={p} />)}
            </div>
          </div>

          {/* ── ROLE ASSIGNMENT PANEL ── appears when a non-system printer is selected */}
          {selectedPrinter && !selectedPrinter.system && (
            <div className="mt-5 rounded-2xl border-2 border-bff-accent/30 bg-bff-accent/5 p-4">
              <div className="text-xs font-bold text-bff-muted uppercase tracking-widest mb-3">
                Assign role — <span className="text-bff-text normal-case font-semibold">{selectedPrinter.name}</span>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => assignRole('receipt')}
                  className={`flex-1 py-2.5 rounded-xl border-2 font-bold text-sm transition-all
                    ${selectedPrinter.role === 'receipt'
                      ? 'border-green-500 bg-green-100 text-green-700'
                      : 'border-bff-border bg-white text-bff-muted hover:border-green-400 hover:text-green-700'}`}
                >
                  🖨️ Set as Receipt Printer
                </button>
                <button
                  onClick={() => assignRole('label')}
                  className={`flex-1 py-2.5 rounded-xl border-2 font-bold text-sm transition-all
                    ${selectedPrinter.role === 'label'
                      ? 'border-blue-500 bg-blue-100 text-blue-700'
                      : 'border-bff-border bg-white text-bff-muted hover:border-blue-400 hover:text-blue-700'}`}
                >
                  🏷️ Set as Label Printer
                </button>
                {selectedPrinter.role && (
                  <button
                    onClick={() => assignRole(selectedPrinter.role!)}
                    className="px-4 py-2.5 rounded-xl border-2 border-red-200 bg-red-50 text-red-600 font-bold text-sm hover:border-red-400 transition-all"
                  >
                    ✕ Clear
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ── CURRENT ASSIGNMENTS SUMMARY ── */}
          <div className="mt-4 flex gap-3">
            {(['receipt', 'label'] as const).map(role => {
              const assigned = printers.find(p => p.role === role);
              return (
                <div key={role} className={`flex-1 rounded-xl border px-3 py-2.5 text-sm ${
                  assigned ? 'border-bff-border bg-bff-surface-2' : 'border-dashed border-bff-border/60 bg-transparent'
                }`}>
                  <div className="text-[10px] font-bold text-bff-muted uppercase tracking-widest mb-0.5">
                    {role === 'receipt' ? '🖨️ Receipt Printer' : '🏷️ Label Printer'}
                  </div>
                  <div className={`font-semibold ${assigned ? 'text-bff-text' : 'text-bff-muted italic text-xs'}`}>
                    {assigned ? assigned.name : 'Not assigned'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── FOOTER BAR ── matches reference: Add Printer left, Close right */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-bff-border bg-bff-surface-2 shrink-0">
           <button
            className="flex items-center gap-2 btn-secondary px-5 py-2.5 border border-bff-border text-sm font-bold"
             onClick={() => setShowAddHelp(value => !value)}
          >
            <span className="text-lg">🖨️</span>
            Add Printer
          </button>
           {showAddHelp && (
             <div className="absolute left-6 bottom-16 w-[330px] rounded-xl border border-bff-border bg-white p-4 shadow-lg text-sm">
               <p className="font-bold text-bff-text mb-1">Connect a printer</p>
               <p className="text-bff-muted leading-relaxed">
                 Browser security prevents the POS from discovering new hardware directly. Add the printer in your computer's printer settings, then reload this screen and assign it to Receipt or Label.
               </p>
             </div>
           )}
          <button
            onClick={onClose}
            className="flex items-center gap-2 btn-primary px-6 py-2.5 text-sm font-bold"
          >
            <span className="text-base">●</span>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
