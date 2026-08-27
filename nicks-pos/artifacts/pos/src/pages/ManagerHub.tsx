import React from 'react';
import { useLocation } from 'wouter';

const TILES = [
  {
    id: 'search',    icon: '🔍', label: 'Search',    path: '/manager-search',
    desc: 'Search customers, tickets & history',
  },
  {
    id: 'graphs',    icon: '📈', label: 'Graphs',    path: '/manager/graphs',
    desc: 'Sales trends & performance charts',
  },
  {
    id: 'process',   icon: '⏳', label: 'Process',   path: '/manager/process',
    desc: 'Day-end & batch operations',
  },
  {
    id: 'summary',   icon: '📊', label: 'Summary',   path: '/reports',
    desc: 'Revenue & payment reports',
  },
  {
    id: 'office',    icon: '🗂️', label: 'Office',    path: '/manager/office',
    desc: 'Notes, tasks & reminders',
  },
  {
    id: 'employees', icon: '👥', label: 'Employees', path: '/staff',
    desc: 'Manage staff & PINs',
  },
  {
    id: 'forms',     icon: '📝', label: 'Forms',     path: '/manager/forms',
    desc: 'Document & print templates',
  },
  {
    id: 'message',   icon: '💬', label: 'Message',   path: '/message',
    desc: 'Broadcast messages to staff',
  },
];

export default function ManagerHub() {
  const [, setLocation] = useLocation();

  return (
    <div className="flex flex-col h-full bg-slate-900">

      {/* ── Header band ── */}
      <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-800 border-b border-slate-600 flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
        <span className="px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest text-white"
              style={{ background: 'linear-gradient(135deg,#f97316,#ea580c)' }}>
          Manager
        </span>
        <span className="text-sm text-slate-400">Select a section below</span>
      </div>

      {/* ── tile grid: 2 cols on phones, 4 cols on md+ ── */}
      <div className="flex-1 flex items-center justify-center p-3 sm:p-4 md:p-8 overflow-y-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6 w-full max-w-3xl">
          {TILES.map(tile => (
            <button
              key={tile.id}
              onClick={() => setLocation(tile.path)}
              className="
                flex flex-col items-center justify-center gap-2 sm:gap-3
                bg-slate-700 border-2 border-slate-600 rounded-2xl
                py-5 sm:py-8 px-3 sm:px-4 text-center
                hover:border-orange-500 hover:bg-slate-600
                active:scale-95 transition-all duration-150 group
              "
            >
              <span className="text-3xl sm:text-4xl group-hover:scale-110 transition-transform duration-150">
                {tile.icon}
              </span>
              <span className="text-xs sm:text-sm font-black text-slate-100 group-hover:text-orange-300 transition-colors">
                {tile.label}
              </span>
              <span className="text-[10px] text-slate-400 leading-tight group-hover:text-slate-300 transition-colors hidden sm:block">
                {tile.desc}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
