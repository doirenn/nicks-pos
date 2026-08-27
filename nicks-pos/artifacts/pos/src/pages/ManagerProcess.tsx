import React, { useState } from 'react';
import { useLocation } from 'wouter';

interface ProcessStep {
  id: string;
  label: string;
  desc: string;
  icon: string;
  done: boolean;
}

const INITIAL_STEPS: ProcessStep[] = [
  { id: 'drawer',   icon: '💰', label: 'Count Cash Drawer',       desc: 'Count and record the closing cash balance',                    done: false },
  { id: 'dropoffs', icon: '📥', label: 'Process Pending Drop-offs', desc: 'Review and confirm all unprocessed drop-off tickets',         done: false },
  { id: 'ready',    icon: '🔔', label: 'Notify Ready Tickets',     desc: 'Send ready notifications for all waiting tickets',             done: false },
  { id: 'racking',  icon: '📦', label: 'Verify Racking',           desc: 'Confirm all items are on the correct rack slot',               done: false },
  { id: 'payments', icon: '💳', label: 'Reconcile Payments',       desc: 'Confirm card and cash totals match the POS summary',           done: false },
  { id: 'backup',   icon: '💾', label: 'Run Daily Backup',         desc: 'Download or push the nightly data backup',                    done: false },
  { id: 'schedule', icon: '📅', label: 'Review Tomorrow\'s Schedule', desc: 'Check staff schedule and any flagged orders for tomorrow',  done: false },
  { id: 'close',    icon: '🔒', label: 'Close Day',                desc: 'Run day-end closing in Management → Closing',                  done: false },
];

export default function ManagerProcess() {
  const [, setLocation] = useLocation();
  const [steps, setSteps]   = useState<ProcessStep[]>(INITIAL_STEPS);
  const [note,  setNote]    = useState('');

  const toggle = (id: string) =>
    setSteps(prev => prev.map(s => s.id === id ? { ...s, done: !s.done } : s));

  const resetAll = () => setSteps(INITIAL_STEPS.map(s => ({ ...s, done: false })));

  const doneCount = steps.filter(s => s.done).length;
  const pct       = Math.round((doneCount / steps.length) * 100);

  return (
    <div className="flex flex-col h-full bg-slate-900">

      {/* Header — wraps on phones */}
      <div className="px-3 sm:px-4 md:px-6 py-3 bg-slate-800 border-b border-slate-600 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3">
          <button onClick={() => setLocation('/manager')} className="text-slate-400 hover:text-orange-400 font-bold text-sm transition-colors">← Manager</button>
          <span className="text-slate-600 hidden sm:inline">|</span>
          <span className="text-orange-400 font-black text-sm uppercase tracking-widest">⏳ Process</span>
        </div>
        <div className="sm:ml-auto flex items-center justify-between w-full sm:w-auto gap-3">
          <span className="text-xs text-slate-400 font-bold">{doneCount}/{steps.length} complete</span>
          <button onClick={resetAll} className="px-3 py-1 bg-slate-700 border border-slate-500 rounded-lg text-xs font-bold text-slate-300 hover:border-slate-300 transition-colors">Reset</button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-slate-700 shrink-0">
        <div className="h-1.5 transition-all duration-500"
             style={{ width: `${pct}%`, background: pct === 100 ? '#22c55e' : '#f97316' }} />
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-5 flex flex-col gap-3">

        {pct === 100 && (
          <div className="flex items-center gap-3 bg-green-900/30 border border-green-600/40 rounded-xl px-4 sm:px-5 py-3">
            <span className="text-2xl">✅</span>
            <div>
              <div className="font-bold text-green-300 text-sm">All steps complete!</div>
              <div className="text-xs text-green-400">Day-end process finished at {new Date().toLocaleTimeString()}</div>
            </div>
          </div>
        )}

        {steps.map((s, i) => (
          <button
            key={s.id}
            onClick={() => toggle(s.id)}
            className={`flex items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl border-2 text-left transition-all
              ${s.done
                ? 'border-green-600/50 bg-green-900/20'
                : 'border-slate-600 bg-slate-800 hover:border-orange-500/60'}`}
          >
            {/* Step number + check */}
            <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 flex items-center justify-center shrink-0 text-sm font-black transition-all
              ${s.done ? 'border-green-500 bg-green-500 text-white' : 'border-slate-500 bg-slate-700 text-slate-400'}`}>
              {s.done ? '✓' : i + 1}
            </div>
            {/* Icon */}
            <span className={`text-xl sm:text-2xl transition-opacity shrink-0 ${s.done ? 'opacity-50' : ''}`}>{s.icon}</span>
            {/* Text */}
            <div className="flex-1 min-w-0">
              <div className={`font-bold text-sm ${s.done ? 'text-slate-400 line-through' : 'text-white'}`}>{s.label}</div>
              <div className="text-xs text-slate-400 mt-0.5 leading-snug">{s.desc}</div>
            </div>
          </button>
        ))}

        {/* Manager note */}
        <div className="mt-2">
          <div className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">End-of-Day Notes</div>
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Notes for tomorrow's opening staff…"
            rows={3}
            className="w-full rounded-xl border border-slate-600 bg-slate-800 text-white px-4 py-3 text-sm outline-none focus:border-orange-400 placeholder-slate-500 resize-none"
          />
        </div>
      </div>
    </div>
  );
}
