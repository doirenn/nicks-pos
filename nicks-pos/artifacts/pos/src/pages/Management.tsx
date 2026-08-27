import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { CenteredModal } from '@/components/CenteredModal';

const TILES = [
  { id: 1,  label: 'Closing',     icon: '🔒', path: '/closing',      note: '' },
  { id: 2,  label: 'Inventory',   icon: '📦', path: '/inventory',    note: '' },
  { id: 3,  label: 'Manager',     icon: '👔', path: '/manager',      note: '' },
  { id: 4,  label: 'Petty Cash',  icon: '💵', path: '/petty-cash',   note: '' },
  { id: 5,  label: 'Reports',     icon: '📊', path: '/reports',      note: '' },
  { id: 6,  label: 'Route',       icon: '🗺️', path: '/route',        note: '' },
  { id: 7,  label: 'Sales Items', icon: '🛍️', path: '/sales-item',   note: '' },
  { id: 8,  label: 'Schedule',    icon: '📅', path: '/schedule',     note: '' },
  { id: 9,  label: 'Setup',       icon: '⚙️', path: '/utility',      note: '' },
  { id: 10, label: 'Staff',       icon: '👥', path: '/staff',        note: '' },
  { id: 11, label: 'Statement',   icon: '📋', path: '/statement',    note: '' },
  { id: 12, label: 'Supplies',    icon: '🧰', path: '/supplies',     note: '' },
  { id: 13, label: 'Utility',     icon: '🔧', path: '/utility',      note: '' },
];

export default function Management() {
  const [, setLocation] = useLocation();
  const [comingSoonNote, setComingSoonNote] = useState('');

  const handleTileClick = (path: string, note: string) => {
    if (note) { setComingSoonNote(note); return; }
    if (path.startsWith('/')) setLocation(path);
  };

  return (
    <div className="p-8 flex flex-col gap-8 h-full max-w-5xl mx-auto w-full">
      <div className="flex items-center gap-3">
        <span className="text-3xl">⚙️</span>
        <h1 className="text-3xl font-bold text-bff-text">Management Tools</h1>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {TILES.map(tile => (
          <button
            key={tile.id}
            onClick={() => handleTileClick(tile.path, tile.note)}
            className={`card p-6 flex flex-col items-center justify-center gap-4 hover:shadow-md transition-all active:scale-95 border hover:border-bff-accent bg-white group h-40 relative ${tile.note ? 'opacity-70 border-bff-border' : 'border-bff-border'}`}
          >
            <span className="text-4xl group-hover:scale-110 transition-transform">{tile.icon}</span>
            <span className="font-bold text-bff-text group-hover:text-bff-nav transition-colors">{tile.label}</span>
            {tile.note && (
              <span className="absolute top-2 right-2 text-xs bg-bff-surface-2 text-bff-muted px-1.5 py-0.5 rounded-full border border-bff-border font-medium">
                Soon
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Coming-soon modal for stub tiles */}
      <CenteredModal
        isOpen={!!comingSoonNote}
        onClose={() => setComingSoonNote('')}
        title="Feature Not Yet Active"
      >
        <div className="p-6 w-[380px] flex flex-col items-center gap-5 text-center">
          <div className="w-16 h-16 rounded-2xl bg-bff-surface-2 border border-bff-border flex items-center justify-center text-4xl">
            🗺️
          </div>
          <p className="text-bff-muted font-medium leading-relaxed">{comingSoonNote}</p>
          <p className="text-xs text-bff-muted/70">Contact your system administrator to enable this module.</p>
          <button onClick={() => setComingSoonNote('')} className="btn-primary px-10 py-2.5">
            OK
          </button>
        </div>
      </CenteredModal>
    </div>
  );
}
