import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';

interface Note {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  createdAt: string;
  color: string;
}

const COLORS = ['#1e293b', '#14532d', '#1e3a5f', '#3b1f2b', '#2d2014'];
const STORAGE_KEY = 'bff-office-notes';

const loadNotes = (): Note[] => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'); } catch { return []; }
};
const saveNotes = (notes: Note[]) => localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));

const newNote = (): Note => ({
  id: String(Date.now()),
  title: '',
  body: '',
  pinned: false,
  createdAt: new Date().toISOString(),
  color: COLORS[0],
});

export default function ManagerOffice() {
  const [, setLocation] = useLocation();
  const [notes,    setNotes]    = useState<Note[]>(loadNotes);
  const [editing,  setEditing]  = useState<Note | null>(null);
  const [filter,   setFilter]   = useState('');
  // Delete confirmation: id of note pending deletion; null = no pending delete
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  useEffect(() => saveNotes(notes), [notes]);

  const save = (n: Note) => {
    if (!n.title.trim() && !n.body.trim()) return;
    setNotes(prev => {
      const idx = prev.findIndex(x => x.id === n.id);
      return idx >= 0 ? prev.map(x => x.id === n.id ? n : x) : [n, ...prev];
    });
    setEditing(null);
  };

  // Request confirmation before deleting; actual delete happens in confirmDel
  const del = (id: string) => {
    setDeleteTarget(id);
  };

  const confirmDel = () => {
    if (!deleteTarget) return;
    setNotes(prev => prev.filter(n => n.id !== deleteTarget));
    setDeleteTarget(null);
    // If the note being deleted was open in the editor, close it
    if (editing?.id === deleteTarget) setEditing(null);
  };

  const togglePin = (id: string) =>
    setNotes(prev => prev.map(n => n.id === id ? { ...n, pinned: !n.pinned } : n));

  const visible = notes
    .filter(n => !filter || `${n.title} ${n.body}`.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  return (
    <div className="flex flex-col h-full bg-slate-900">

      {/* Header — wraps on phones */}
      <div className="px-3 sm:px-4 md:px-6 py-3 bg-slate-800 border-b border-slate-600 flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
        <button onClick={() => setLocation('/manager')} className="text-slate-400 hover:text-orange-400 font-bold text-sm transition-colors">← Manager</button>
        <span className="text-slate-600">|</span>
        <span className="text-orange-400 font-black text-sm uppercase tracking-widest">🗂️ Office Notes</span>
        <div className="w-full sm:w-auto sm:ml-auto flex items-center gap-2 sm:gap-3 mt-1 sm:mt-0">
          <input
            type="text" value={filter} onChange={e => setFilter(e.target.value)}
            placeholder="Search notes…"
            className="flex-1 sm:w-48 rounded-lg border border-slate-600 bg-slate-700 text-white px-3 py-1.5 text-xs outline-none focus:border-orange-400 placeholder-slate-500"
          />
          <button
            onClick={() => setEditing(newNote())}
            className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-black transition-colors shrink-0"
          >+ New Note</button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-5">
        {visible.length === 0 && !editing && (
          <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
            <span className="text-5xl opacity-30">🗂️</span>
            <p className="text-slate-400 text-sm">No notes yet.<br/>Click <strong className="text-orange-400">+ New Note</strong> to add one.</p>
          </div>
        )}

        {/* Notes grid — 1 col mobile, 2 on sm, 3 on xl */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {visible.map(n => (
            <div
              key={n.id}
              className="relative rounded-xl border border-slate-600 p-4 flex flex-col gap-2 cursor-pointer hover:border-orange-500/60 transition-all"
              style={{ background: n.color }}
              onClick={() => setEditing({ ...n })}
            >
              {/* Pin badge */}
              {n.pinned && (
                <span className="absolute top-2 right-2 text-orange-400 text-xs">📌</span>
              )}
              <div className="font-bold text-sm text-white line-clamp-1">{n.title || <span className="italic text-slate-400">Untitled</span>}</div>
              <div className="text-xs text-slate-300 line-clamp-4 whitespace-pre-wrap flex-1">{n.body}</div>
              <div className="text-[10px] text-slate-400 mt-auto">
                {new Date(n.createdAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Edit modal — full-width safe on phones */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
          <div className="bg-slate-800 border border-slate-600 rounded-2xl shadow-2xl w-full max-w-[calc(100vw-1.5rem)] sm:max-w-[480px] flex flex-col overflow-hidden">
            {/* Colour bar */}
            <div className="flex gap-2 px-4 sm:px-5 py-3 border-b border-slate-600">
              {COLORS.map(c => (
                <button key={c} onClick={() => setEditing(e => e ? { ...e, color: c } : e)}
                  className={`w-6 h-6 rounded-full border-2 transition-all ${editing.color === c ? 'border-orange-400 scale-110' : 'border-slate-500'}`}
                  style={{ background: c }} />
              ))}
              <div className="ml-auto flex items-center gap-2">
                <button onClick={() => setEditing(e => e ? { ...e, pinned: !e.pinned } : e)}
                  className={`text-sm transition-colors ${editing.pinned ? 'text-orange-400' : 'text-slate-400 hover:text-slate-200'}`}>
                  📌 {editing.pinned ? 'Pinned' : 'Pin'}
                </button>
                {notes.find(n => n.id === editing.id) && (
                  <button onClick={() => del(editing.id)}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors">🗑️ Delete</button>
                )}
              </div>
            </div>
            <div className="p-4 sm:p-5 flex flex-col gap-3">
              <input
                type="text" value={editing.title} onChange={e => setEditing(n => n ? { ...n, title: e.target.value } : n)}
                placeholder="Title"
                className="w-full bg-transparent border-b border-slate-600 text-white font-bold text-base outline-none focus:border-orange-400 pb-2 placeholder-slate-500"
              />
              <textarea
                value={editing.body} onChange={e => setEditing(n => n ? { ...n, body: e.target.value } : n)}
                placeholder="Note…"
                rows={6}
                className="w-full bg-transparent text-slate-200 text-sm outline-none resize-none placeholder-slate-500"
              />
            </div>
            <div className="flex gap-3 px-4 sm:px-5 py-3 sm:py-4 border-t border-slate-600">
              <button onClick={() => setEditing(null)} className="flex-1 py-2 rounded-xl bg-slate-700 border border-slate-500 text-slate-300 text-sm font-bold hover:bg-slate-600 transition-colors">Cancel</button>
              <button onClick={() => save(editing!)} className="flex-1 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-black transition-colors">Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation overlay — shown on top of the edit modal if open */}
      {deleteTarget !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <div className="bg-slate-800 border border-slate-600 rounded-2xl shadow-2xl w-full max-w-sm p-6 flex flex-col gap-5">
            <p className="text-white font-bold text-base">Delete this note?</p>
            <p className="text-slate-300 text-sm">This cannot be undone.</p>
            <div className="flex gap-3 pt-2 border-t border-slate-600">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2 rounded-xl bg-slate-700 border border-slate-500 text-slate-300 text-sm font-bold hover:bg-slate-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDel}
                className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-black transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
