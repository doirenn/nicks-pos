import React, { useState, useEffect } from 'react';

/* ── types ─────────────────────────────────────────────────────────────────── */
export interface DisplaySettings {
  fontSize: 'normal' | 'large' | 'xl';
  colorScheme: 'bff' | 'dark' | 'classic';
  homeTiles: string[];   // ids of tiles shown on home screen
}

/* ── all available home tiles ────────────────────────────────────────────────── */
const ALL_HOME_TILES: Array<{ id: string; icon: string; label: string }> = [
  { id: 'pos',        icon: '🛍️', label: 'Drop & Pickup' },
  { id: 'new-ticket', icon: '➕', label: 'New Ticket' },
  { id: 'search',     icon: '🔍', label: 'Search' },
  { id: 'sales',      icon: '🏷️', label: 'Sales Items' },
  { id: 'racking',    icon: '📦', label: 'Racking' },
  { id: 'schedule',   icon: '📅', label: 'Schedule' },
  { id: 'messages',   icon: '💬', label: 'Messages' },
  { id: 'management', icon: '⚙️', label: 'Management' },
];

const DEFAULTS: DisplaySettings = {
  fontSize:    'normal',
  colorScheme: 'bff',
  homeTiles:   ALL_HOME_TILES.map(t => t.id),
};

const LS_KEY = 'bff-display-settings';

export function loadDisplaySettings(): DisplaySettings {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {}
  return DEFAULTS;
}

function saveDisplaySettings(s: DisplaySettings) {
  localStorage.setItem(LS_KEY, JSON.stringify(s));
}

/* ── helper ─────────────────────────────────────────────────────────────────── */
const FONT_LABELS: Record<string, string> = {
  normal: 'Normal (100%)',
  large:  'Large (115%)',
  xl:     'Extra Large (130%)',
};

const SCHEME_LABELS: Record<string, string> = {
  bff:     'BFF Default (Lime / Navy)',
  dark:    'Dark Mode',
  classic: 'Classic (Grey)',
};

/* ── tabs ───────────────────────────────────────────────────────────────────── */
type Tab = 'home' | 'appearance';

/* ── component ───────────────────────────────────────────────────────────────── */
interface Props { isOpen: boolean; onClose: () => void; }

export function DisplayModal({ isOpen, onClose }: Props) {
  const [tab,      setTab]      = useState<Tab>('home');
  const [settings, setSettings] = useState<DisplaySettings>(loadDisplaySettings);
  const [applied,  setApplied]  = useState(false);

  // re-sync from storage when opened
  useEffect(() => { if (isOpen) setSettings(loadDisplaySettings()); }, [isOpen]);

  if (!isOpen) return null;

  const toggleTile = (id: string) => {
    setSettings(s => ({
      ...s,
      homeTiles: s.homeTiles.includes(id)
        ? s.homeTiles.filter(t => t !== id)
        : [...s.homeTiles, id],
    }));
    setApplied(false);
  };

  const handleApply = () => {
    saveDisplaySettings(settings);
    setApplied(true);
  };

  const handleOk = () => {
    saveDisplaySettings(settings);
    onClose();
  };

  const handleRestoreDefaults = () => {
    setSettings(DEFAULTS);
    setApplied(false);
  };

  const previewTiles = ALL_HOME_TILES.filter(t => settings.homeTiles.includes(t.id));

  return (
    /* ── backdrop ── */
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-bff-nav/50 backdrop-blur-sm p-6">
      <div
        className="bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-bff-border"
        style={{ width: 680, maxHeight: '90vh' }}
      >

        {/* ── TITLE BAR ── matches the Windows dialog title bar style */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-bff-nav shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="text-lg">🖥️</span>
            <span className="text-white font-bold text-sm">Display Options</span>
          </div>
          <button
            onClick={onClose}
            className="w-6 h-6 flex items-center justify-center rounded text-white/70 hover:text-white hover:bg-white/20 text-xs font-black transition-colors"
          >✕</button>
        </div>

        {/* ── TABS ── */}
        <div className="flex border-b border-bff-border bg-bff-surface-2 shrink-0 px-4 pt-3 gap-1">
          {(['home', 'appearance'] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-5 py-2 text-sm font-bold rounded-t-xl border-b-2 transition-colors capitalize
                ${tab === t
                  ? 'border-bff-accent bg-white text-bff-nav'
                  : 'border-transparent text-bff-muted hover:text-bff-text'}`}
            >
              {t === 'home' ? '🏠 Home Screen' : '🎨 Appearance'}
            </button>
          ))}
        </div>

        {/* ── CONTENT ── */}
        <div className="flex-1 overflow-y-auto min-h-0">

          {/* ── HOME SCREEN TAB ── */}
          {tab === 'home' && (
            <div className="p-5 flex flex-col gap-5">

              {/* Checkbox group — matches reference's "Desktop icons" checkbox list */}
              <div className="border border-bff-border rounded-xl overflow-hidden">
                <div className="bg-bff-surface-2 px-4 py-2.5 border-b border-bff-border">
                  <span className="text-xs font-bold text-bff-muted uppercase tracking-widest">
                    Home Screen Tiles
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-0 divide-y divide-bff-border">
                  {ALL_HOME_TILES.map((tile, i) => {
                    const checked = settings.homeTiles.includes(tile.id);
                    return (
                      <label
                        key={tile.id}
                        className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors
                          ${i % 2 === 0 ? 'border-r border-bff-border' : ''}
                          ${checked ? 'bg-white' : 'bg-bff-surface-2/50'}
                          hover:bg-bff-accent/5`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTile(tile.id)}
                          className="w-4 h-4 rounded accent-bff-accent cursor-pointer"
                        />
                        <span className="text-base leading-none">{tile.icon}</span>
                        <span className="text-sm font-semibold text-bff-text">{tile.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Preview grid — matches reference's icon preview area */}
              <div className="border border-bff-border rounded-xl overflow-hidden">
                <div className="bg-bff-surface-2 px-4 py-2.5 border-b border-bff-border flex items-center justify-between">
                  <span className="text-xs font-bold text-bff-muted uppercase tracking-widest">Preview</span>
                  <span className="text-xs text-bff-muted">{previewTiles.length} tiles shown</span>
                </div>
                <div className="p-4 bg-gradient-to-br from-bff-surface-2 to-white min-h-[120px]">
                  {previewTiles.length === 0 ? (
                    <div className="flex items-center justify-center h-24 text-bff-muted text-sm italic">
                      No tiles selected — home screen will be empty
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {previewTiles.map(tile => (
                        <div
                          key={tile.id}
                          className="flex flex-col items-center gap-1 w-16 p-2 rounded-xl bg-white border border-bff-border shadow-sm"
                        >
                          <span className="text-2xl leading-none">{tile.icon}</span>
                          <span className="text-[9px] font-bold text-bff-muted text-center leading-tight truncate w-full text-center">
                            {tile.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Restore Defaults — matches reference's "Restore Default" button */}
              <div className="flex justify-end">
                <button
                  onClick={handleRestoreDefaults}
                  className="btn-secondary px-5 py-2 text-sm border border-bff-border"
                >
                  Restore Defaults
                </button>
              </div>
            </div>
          )}

          {/* ── APPEARANCE TAB ── */}
          {tab === 'appearance' && (
            <div className="p-5 flex flex-col gap-5">

              {/* Font size */}
              <div className="border border-bff-border rounded-xl overflow-hidden">
                <div className="bg-bff-surface-2 px-4 py-2.5 border-b border-bff-border">
                  <span className="text-xs font-bold text-bff-muted uppercase tracking-widest">Font Size</span>
                </div>
                <div className="divide-y divide-bff-border">
                  {(['normal', 'large', 'xl'] as const).map(size => (
                    <label
                      key={size}
                      className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors
                        ${settings.fontSize === size ? 'bg-bff-accent/5' : 'hover:bg-bff-surface-2'}`}
                    >
                      <input
                        type="radio"
                        name="fontSize"
                        value={size}
                        checked={settings.fontSize === size}
                        onChange={() => { setSettings(s => ({ ...s, fontSize: size })); setApplied(false); }}
                        className="w-4 h-4 accent-bff-accent cursor-pointer"
                      />
                      <div>
                        <div className="text-sm font-semibold text-bff-text">{FONT_LABELS[size]}</div>
                        {settings.fontSize === size && (
                          <div className="text-xs text-bff-muted">Currently selected</div>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Color scheme */}
              <div className="border border-bff-border rounded-xl overflow-hidden">
                <div className="bg-bff-surface-2 px-4 py-2.5 border-b border-bff-border">
                  <span className="text-xs font-bold text-bff-muted uppercase tracking-widest">Color Scheme</span>
                </div>
                <div className="divide-y divide-bff-border">
                  {(['bff', 'dark', 'classic'] as const).map(scheme => (
                    <label
                      key={scheme}
                      className={`flex items-center gap-4 px-4 py-3 cursor-pointer transition-colors
                        ${settings.colorScheme === scheme ? 'bg-bff-accent/5' : 'hover:bg-bff-surface-2'}
                        ${scheme !== 'bff' ? 'opacity-50' : ''}`}
                    >
                      <input
                        type="radio"
                        name="colorScheme"
                        value={scheme}
                        checked={settings.colorScheme === scheme}
                        onChange={() => { if (scheme === 'bff') { setSettings(s => ({ ...s, colorScheme: scheme })); setApplied(false); }}}
                        className="w-4 h-4 accent-bff-accent cursor-pointer"
                        disabled={scheme !== 'bff'}
                      />
                      {/* Color swatch preview */}
                      <div className="flex gap-1.5 items-center">
                        {scheme === 'bff'     && <><div className="w-5 h-5 rounded bg-[#d4f72c] border border-bff-border" /><div className="w-5 h-5 rounded bg-[#1a2b4a] border border-bff-border" /></>}
                        {scheme === 'dark'    && <><div className="w-5 h-5 rounded bg-[#1a1a2e] border border-bff-border" /><div className="w-5 h-5 rounded bg-[#0f3460] border border-bff-border" /></>}
                        {scheme === 'classic' && <><div className="w-5 h-5 rounded bg-[#e8e8e8] border border-bff-border" /><div className="w-5 h-5 rounded bg-[#555] border border-bff-border" /></>}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-bff-text">{SCHEME_LABELS[scheme]}</div>
                        {scheme !== 'bff' && <div className="text-xs text-bff-muted">Not available in the web POS</div>}
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Font size live preview */}
              <div className="border border-bff-border rounded-xl p-4 bg-bff-surface-2">
                <div className="text-xs font-bold text-bff-muted uppercase tracking-widest mb-3">Text Preview</div>
                <div className={`font-semibold text-bff-text ${settings.fontSize === 'xl' ? 'text-xl' : settings.fontSize === 'large' ? 'text-lg' : 'text-base'}`}>
                  Nick's Shoe Repair — Best Foot Forward POS
                </div>
                <div className={`text-bff-muted mt-1 ${settings.fontSize === 'xl' ? 'text-base' : settings.fontSize === 'large' ? 'text-sm' : 'text-xs'}`}>
                  Customer details, ticket info, and financial data appear at this size.
                </div>
              </div>

              <div className="flex justify-end">
                <button onClick={handleRestoreDefaults} className="btn-secondary px-5 py-2 text-sm border border-bff-border">
                  Restore Defaults
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── FOOTER BAR — OK / Cancel / Apply ── matches reference exactly */}
        <div className="flex items-center justify-between px-5 py-4 border-t border-bff-border bg-bff-surface-2 shrink-0">
          <div className="text-xs text-bff-muted italic">
            {applied
              ? '✓ Changes applied — reload pages to see font-size updates'
              : 'Changes take effect after applying'}
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="btn-secondary px-6 py-2 text-sm border border-bff-border"
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              disabled={applied}
              className="btn-secondary px-6 py-2 text-sm border border-bff-border disabled:opacity-40"
            >
              Apply
            </button>
            <button
              onClick={handleOk}
              className="btn-primary px-6 py-2 text-sm"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
