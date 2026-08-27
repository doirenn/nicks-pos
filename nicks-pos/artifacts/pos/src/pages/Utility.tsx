import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { CenteredModal, AccessDeniedModal } from '@/components/CenteredModal';
import { NumericKeypad } from '@/components/NumericKeypad';
import { ImportModal } from '@/components/ImportModal';
import { ExportModal } from '@/components/ExportModal';
import { useStore } from '@/store';
import { PrinterModal } from '@/components/PrinterModal';
import { DisplayModal } from '@/components/DisplayModal';
import { SoundModal } from '@/components/SoundModal';
import { PurgeModal } from '@/components/PurgeModal';
import { ChangeServerModal } from '@/components/ChangeServerModal';
import { BackupModal } from '@/components/BackupModal';
import { QuickBooksModal } from '@/components/QuickBooksModal';

/* ── types ─────────────────────────────────────────────────────────────────── */
interface Tile {
  id: string;
  name: string;
  icon: string;
  action?: string;
  /** Tile is fully unavailable — greyed out, not clickable */
  disabled?: boolean;
  /** Tile triggers the AccessDenied modal */
  restricted?: boolean;
  /** Tile is browser/OS-only or unimplemented — shows an honest explanation */
  unavailable?: boolean;
  /** Short reason shown in the unavailable modal */
  unavailableReason?: string;
}

/* ── section data ───────────────────────────────────────────────────────────── */
const SYSTEM_TILES: Tile[] = [
  { id: '01', name: 'Display',       icon: '🖥️',  action: 'display' },
  {
    id: '02', name: 'System', icon: '⚙️',
    unavailable: true,
    unavailableReason: 'System settings are managed by your device\'s operating system and cannot be configured inside the POS. Open your device\'s Settings app to adjust display, network, and OS preferences.',
  },
  { id: '03', name: 'Date & Time',   icon: '🕐',  action: 'datetime' },
  { id: '04', name: 'Printer',       icon: '🖨️',  action: 'printer' },
  { id: '05', name: 'Sound',         icon: '🔊',  action: 'sound' },
  {
    id: '06', name: 'Touch Screen', icon: '✋',
    unavailable: true,
    unavailableReason: 'Touch-screen calibration is handled by your device\'s operating system. Use your OS settings or manufacturer tools to recalibrate the touch input.',
  },
];

const DATA_TILES: Tile[] = [
  { id: '07', name: 'Export',          icon: '📤', action: 'export' },
  { id: '08', name: 'Import',          icon: '📥', action: 'import' },
  { id: '09', name: 'Purge',           icon: '🗑️', action: 'purge' },
  {
    id: '10', name: 'Reset Test Data', icon: '🔄',
    unavailable: true,
    unavailableReason: 'Reset Test Data is not available in this version. Contact your system administrator if you need to reset a training or demo database.',
  },
];

const SERVER_TILES: Tile[] = [
  { id: '11', name: 'Change Server',  icon: '🌐', action: 'server' },
  { id: '12', name: 'Backup',         icon: '💾', action: 'backup' },
];

const WINDOWS_TILES: Tile[] = [
  {
    id: '13', name: 'Web Only', icon: '🌐',
    unavailable: true,
    unavailableReason: 'This option applies only to the Windows desktop POS client and is not available in the web browser version.',
  },
  { id: '14', name: 'Export to QB',   icon: '📊', action: 'quickbooks' },
  { id: '15', name: 'Language',       icon: '🌍', restricted: true },
];

const PASSWORD_TILES: Tile[] = [
  { id: '16', name: 'Password',           icon: '🔑', action: 'password' },
  {
    id: '17', name: 'Reset Encryption', icon: '🔐',
    unavailable: true,
    unavailableReason: 'Encryption reset requires direct database access and must be performed by a system administrator. This action cannot be completed from the POS.',
  },
  {
    id: '18', name: 'Price Code', icon: '🏷️',
    action: 'pricecodes',
  },
];

/* ── modal titles ───────────────────────────────────────────────────────────── */
const MODAL_TITLES: Record<string, string> = {
  datetime:   'Date & Time',
  password:   'Password Management',
  printer:    'Printers',
  purge:      'Purge Old Data',
  server:     'Change Server',
  backup:     'Backup',
  drawer:     'Open Cash Drawer',
  timeclock:  'Time Clock',
  unavailable:'Not Available',
};

/* ── tile component ─────────────────────────────────────────────────────────── */
function UtilityTile({
  tile, onClick,
}: { tile: Tile; onClick: (t: Tile) => void }) {
  const isInactive = tile.disabled || tile.unavailable;
  return (
    <button
      onClick={() => !tile.disabled && onClick(tile)}
      disabled={tile.disabled}
      aria-disabled={tile.unavailable ? true : undefined}
      aria-label={
        tile.unavailable
          ? `${tile.name} — not available in this version`
          : tile.name
      }
      className={`
        relative flex flex-col items-center justify-center gap-2
        rounded-2xl border-2 p-3 h-28 w-full
        transition-all duration-150
        ${tile.disabled
          ? 'opacity-35 cursor-not-allowed bg-bff-surface-2 border-bff-border'
          : tile.unavailable
            ? 'opacity-50 cursor-pointer bg-bff-surface-2 border-bff-border hover:border-amber-300 hover:opacity-70'
            : 'bg-white border-bff-border hover:border-bff-accent hover:shadow-md hover:-translate-y-0.5 active:scale-95 cursor-pointer group'
        }
      `}
    >
      {/* Number badge */}
      <span className="absolute top-2 left-2.5 text-[10px] font-black text-bff-muted/60 font-mono leading-none">
        {tile.id}
      </span>
      {/* Unavailable badge */}
      {tile.unavailable && (
        <span className="absolute top-1.5 right-1.5 text-[9px] font-bold text-amber-600 bg-amber-50 border border-amber-200 rounded px-1 leading-tight">
          N/A
        </span>
      )}
      {/* Icon */}
      <span className={`text-3xl leading-none transition-transform ${!isInactive ? 'group-hover:scale-110' : ''}`}>
        {tile.icon}
      </span>
      {/* Name */}
      <span className="text-xs font-bold text-bff-text text-center leading-tight px-1">
        {tile.name}
      </span>
    </button>
  );
}

/* ── section heading ─────────────────────────────────────────────────────────── */
function SectionHead({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="text-sm font-bold text-bff-text">{title}</span>
      <span className="text-bff-muted text-xs">▼</span>
    </div>
  );
}

/* ── sidebar action button ──────────────────────────────────────────────────── */
function SidebarBtn({
  icon, label, color = 'bg-bff-surface-2 border-bff-border hover:border-bff-accent',
  onClick,
}: {
  icon: string;
  label: string;
  color?: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 px-3 py-4 w-full md:w-full min-w-[100px] transition-all active:scale-95 hover:-translate-y-0.5 hover:shadow-md ${color}`}
    >
      <span className="text-2xl leading-none">{icon}</span>
      <span className="text-xs font-bold text-center leading-tight">{label}</span>
    </button>
  );
}

/* ── main component ─────────────────────────────────────────────────────────── */
export default function Utility() {
  const [, setLocation]  = useLocation();
  const { setCurrentUser } = useStore();

  const [deniedOpen,  setDeniedOpen]  = useState(false);
  const [importOpen,  setImportOpen]  = useState(false);
  const [exportOpen,  setExportOpen]  = useState(false);
  const [printerOpen, setPrinterOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [soundOpen,   setSoundOpen]   = useState(false);
  const [purgeOpen,   setPurgeOpen]   = useState(false);
  const [serverOpen,  setServerOpen]  = useState(false);
  const [backupOpen,  setBackupOpen]  = useState(false);
  const [qbOpen,      setQbOpen]      = useState(false);
  const [modal, setModal] = useState<{ type: string; open: boolean; unavailableReason?: string }>({ type: '', open: false });

  const openModal = (type: string, unavailableReason?: string) => {
    setModal({ type, open: true, unavailableReason });
  };
  const closeModal = () => {
    setModal({ type: '', open: false });
  };

  const handleTile = (tile: Tile) => {
    if (tile.disabled) return;
    if (tile.restricted)   { setDeniedOpen(true); return; }
    if (tile.unavailable)  { openModal('unavailable', tile.unavailableReason); return; }
    if (tile.action === 'import')     { setImportOpen(true);  return; }
    if (tile.action === 'export')     { setExportOpen(true);  return; }
    if (tile.action === 'printer')    { setPrinterOpen(true); return; }
    if (tile.action === 'display')    { setDisplayOpen(true); return; }
    if (tile.action === 'sound')      { setSoundOpen(true);   return; }
    if (tile.action === 'purge')      { setPurgeOpen(true);   return; }
    if (tile.action === 'server')     { setServerOpen(true);  return; }
    if (tile.action === 'backup')     { setBackupOpen(true);  return; }
    if (tile.action === 'quickbooks') { setQbOpen(true);      return; }
    if (tile.action === 'pricecodes') { setLocation('/price-codes'); return; }
    if (tile.action) openModal(tile.action);
  };

  const handleExit = () => {
    setCurrentUser(null);
    setLocation('/login');
  };

  return (
    <div className="flex flex-col md:flex-row h-full gap-0 overflow-hidden bg-bff-surface-2">

      {/* ── MAIN CONTENT ─────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-y-auto p-4 md:p-6 gap-5 min-w-0">

        {/* Header */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-2xl">🔧</span>
          <h1 className="text-2xl font-black text-bff-text">Utility</h1>
          <span className="ml-2 text-xs font-bold text-bff-muted border border-bff-border rounded-full px-3 py-1">
            System Configuration
          </span>
        </div>

        {/* ── SYSTEM (full width, 6 tiles) ── */}
        <div className="bg-white rounded-2xl border border-bff-border p-5 shadow-sm shrink-0">
          <SectionHead title="System" />
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {SYSTEM_TILES.map(t => <UtilityTile key={t.id} tile={t} onClick={handleTile} />)}
          </div>
        </div>

        {/* ── DATA + SERVER (side by side) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 shrink-0">
          <div className="bg-white rounded-2xl border border-bff-border p-5 shadow-sm">
            <SectionHead title="Data" />
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
              {DATA_TILES.map(t => <UtilityTile key={t.id} tile={t} onClick={handleTile} />)}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-bff-border p-5 shadow-sm">
            <SectionHead title="Server" />
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3">
              {SERVER_TILES.map(t => <UtilityTile key={t.id} tile={t} onClick={handleTile} />)}
              {/* Empty placeholder to maintain grid height */}
              <div className="h-28 hidden xl:block" />
            </div>
          </div>
        </div>

        {/* ── WINDOWS + PASSWORD (side by side) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 shrink-0">
          <div className="bg-white rounded-2xl border border-bff-border p-5 shadow-sm">
            <SectionHead title="Windows" />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {WINDOWS_TILES.map(t => <UtilityTile key={t.id} tile={t} onClick={handleTile} />)}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-bff-border p-5 shadow-sm">
            <SectionHead title="Password" />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {PASSWORD_TILES.map(t => <UtilityTile key={t.id} tile={t} onClick={handleTile} />)}
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT SIDEBAR ────────────────────────────────────────────────── */}
      <div className="w-full md:w-36 shrink-0 flex flex-row md:flex-col gap-3 p-4 bg-bff-nav/5 border-t md:border-t-0 md:border-l border-bff-border overflow-x-auto">
        <SidebarBtn
          icon="🔃"
          label="Drop & Pickup"
          color="bg-bff-accent/10 border-bff-accent/40 hover:border-bff-accent text-bff-nav hover:shadow-md"
          onClick={() => setLocation('/pos')}
        />
        <SidebarBtn
          icon="🗄️"
          label="Open Drawer"
          color="bg-white border-bff-border hover:border-bff-accent text-bff-text hover:shadow-md"
          onClick={() => openModal('drawer')}
        />
        <SidebarBtn
          icon="🕐"
          label="Time Clock"
          color="bg-white border-bff-border hover:border-bff-accent text-bff-text hover:shadow-md"
          onClick={() => openModal('timeclock')}
        />
        <div className="flex-1 hidden md:block" />
        <SidebarBtn
          icon="🚪"
          label="Exit"
          color="bg-red-50 border-red-200 hover:border-red-400 text-red-700 hover:shadow-md"
          onClick={handleExit}
        />
      </div>

      {/* ── MODALS ───────────────────────────────────────────────────────── */}
      <AccessDeniedModal isOpen={deniedOpen} onClose={() => setDeniedOpen(false)} />
      <ImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} />
      <ExportModal isOpen={exportOpen} onClose={() => setExportOpen(false)} />
      <PrinterModal isOpen={printerOpen} onClose={() => setPrinterOpen(false)} />
      <DisplayModal isOpen={displayOpen} onClose={() => setDisplayOpen(false)} />
      <SoundModal   isOpen={soundOpen}   onClose={() => setSoundOpen(false)} />
      <PurgeModal        isOpen={purgeOpen}   onClose={() => setPurgeOpen(false)} />
      <ChangeServerModal isOpen={serverOpen}  onClose={() => setServerOpen(false)} />
      <BackupModal       isOpen={backupOpen}  onClose={() => setBackupOpen(false)} />
      <QuickBooksModal   isOpen={qbOpen}      onClose={() => setQbOpen(false)} />

      <CenteredModal isOpen={modal.open} onClose={closeModal} title={MODAL_TITLES[modal.type] ?? 'Option'}>
        <div className="p-5 min-w-[320px]">

          {/* Date & Time — read-only display, no fake authorization */}
          {modal.type === 'datetime' && (
            <div className="flex flex-col items-center gap-4 py-2">
              <span className="text-5xl">🕐</span>
              <div className="text-center">
                <div className="text-3xl font-black font-mono text-bff-text">
                  {new Date().toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>
                <div className="text-sm text-bff-muted mt-1">
                  {new Date().toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-center w-full">
                <p className="text-sm font-bold text-amber-800">Date and time are set by your device</p>
                <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                  The POS cannot change your system clock. To adjust the date or time, use your operating system's Date &amp; Time settings. Changes take effect immediately in the POS.
                </p>
              </div>
              <button onClick={closeModal} className="btn-secondary px-8 py-2">Close</button>
            </div>
          )}

          {/* Password management — route to Staff, no fake PIN auth */}
          {modal.type === 'password' && (
            <div className="flex flex-col items-center gap-4 py-2 text-center">
              <span className="text-5xl">🔑</span>
              <div>
                <p className="font-bold text-bff-text">Staff PINs are managed in Staff records</p>
                <p className="text-sm text-bff-muted mt-2 leading-relaxed">
                  Each staff member signs in with their POS PIN. To change or reset a PIN, go to{' '}
                  <strong>Management → Staff</strong> and edit the staff member's account.
                </p>
                <p className="text-xs text-bff-muted mt-2 leading-relaxed">
                  Manager authorisation is required to access Staff records. The currently active session is not affected until the next login.
                </p>
              </div>
              <div className="flex gap-3 w-full">
                <button onClick={closeModal} className="flex-1 btn-secondary py-2.5">Close</button>
                <button
                  onClick={() => { closeModal(); setLocation('/management'); }}
                  className="flex-1 btn-primary py-2.5"
                >
                  Go to Management
                </button>
              </div>
            </div>
          )}

          {/* Cash drawer — hardware bridge not configured */}
          {modal.type === 'drawer' && (
            <div className="flex flex-col items-center gap-5 py-2 text-center">
              <span className="text-5xl">🗄️</span>
              <div>
                <p className="font-bold text-bff-text">Cash drawer control is not available</p>
                <p className="text-sm text-bff-muted mt-2 leading-relaxed">
                  Opening the cash drawer from the POS requires a compatible hardware bridge
                  (e.g. a receipt printer with a drawer kick port configured to accept
                  software signals). No such bridge has been set up for this installation.
                </p>
              </div>
              <div className="w-full rounded-xl bg-amber-50 border border-amber-200 p-3 text-left">
                <p className="text-xs font-bold text-amber-800 mb-1">To enable this feature:</p>
                <p className="text-xs text-amber-700 leading-relaxed">
                  Connect a supported receipt printer with a cash-drawer port and configure the
                  hardware bridge in your system settings. Contact your system administrator
                  for assistance.
                </p>
              </div>
              <button onClick={closeModal} className="btn-secondary px-8 py-2">Close</button>
            </div>
          )}

          {/* Time clock */}
          {modal.type === 'timeclock' && (
            <div className="flex flex-col items-center gap-4 py-2">
              <span className="text-5xl">🕐</span>
              <div className="text-center">
                <div className="text-3xl font-black font-mono text-bff-text">
                  {new Date().toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>
                <div className="text-sm text-bff-muted mt-1">
                  {new Date().toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </div>
              </div>
              <div className="rounded-xl bg-bff-surface-2 border border-bff-border p-4 text-center">
                <p className="text-sm font-bold text-bff-text">Time clock is not enabled</p>
                <p className="text-xs text-bff-muted mt-1">
                  Staff attendance is currently managed through the schedule. Enable the time-clock module when you are ready to track clock-in and clock-out events.
                </p>
              </div>
              <button onClick={closeModal} className="btn-secondary px-8 py-2">Close</button>
            </div>
          )}

          {/* Not available — device/OS/unimplemented */}
          {modal.type === 'unavailable' && (
            <div className="flex flex-col items-center gap-4 py-2 text-center">
              <span className="text-4xl">🚫</span>
              <div>
                <p className="font-bold text-bff-text">Not available</p>
                <p className="text-sm text-bff-muted mt-2 leading-relaxed">
                  {modal.unavailableReason ?? 'This option is not available in the current version of the POS.'}
                </p>
              </div>
              <button onClick={closeModal} className="btn-secondary px-8 py-2">Close</button>
            </div>
          )}
        </div>
      </CenteredModal>
    </div>
  );
}
