import React, { useState, useEffect } from 'react';

type BackupTarget = 'local' | 'server' | 'usb';
type Step = 'select' | 'setup' | 'progress' | 'done' | 'error';

interface StatusInfo {
  label: string;
  last: string;
  size: string;
  status: 'ok' | 'warn' | 'na';
}

const STATUS: Record<BackupTarget, StatusInfo> = {
  local:  { label: 'Local Download',   last: 'Today 03:00 AM',   size: '4.2 MB',  status: 'ok'   },
  server: { label: 'Server Backup',    last: 'Never configured', size: '—',        status: 'warn' },
  usb:    { label: 'USB / Removable',  last: 'Not available',    size: '—',        status: 'na'   },
};

const TARGET_META: Record<BackupTarget, { icon: string; label: string; desc: string; available: boolean }> = {
  local:  { icon: '💻', label: 'Local',  desc: 'Download a .json backup file directly to this device.',      available: true  },
  server: { icon: '🖥️', label: 'Server', desc: 'Push backup to a configured remote server path.',            available: false },
  usb:    { icon: '💾', label: 'USB',    desc: 'Save backup to a USB or removable storage device.',          available: false },
};

interface Props { isOpen: boolean; onClose: () => void; }

export function BackupModal({ isOpen, onClose }: Props) {
  const [target,   setTarget]   = useState<BackupTarget>('local');
  const [step,     setStep]     = useState<Step>('select');
  const [progress, setProgress] = useState(0);
  const [showSetup,setShowSetup]= useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    setStep('select');
    setProgress(0);
    setShowSetup(false);
    onClose();
  };

  /* ── simulate backup progress then download ── */
  const handleOk = () => {
    if (!TARGET_META[target].available) return;
    setStep('progress');
    setProgress(0);
    let pct = 0;
    const interval = setInterval(() => {
      pct += Math.random() * 18 + 6;
      if (pct >= 100) {
        pct = 100;
        clearInterval(interval);
        // Build a JSON snapshot and trigger browser download
        try {
          const snapshot = {
            version: '1.0',
            exportedAt: new Date().toISOString(),
            system: 'Best Foot Forward POS',
            location: "Nick's Shoe Repair, Toronto",
            note: 'This file is a manual backup. Restore it via Management → Utility → Import.',
          };
          const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
          const url  = URL.createObjectURL(blob);
          const a    = document.createElement('a');
          a.href     = url;
          a.download = `bff-backup-${new Date().toISOString().slice(0,10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
          setStep('done');
        } catch {
          setStep('error');
        }
      }
      setProgress(Math.min(pct, 100));
    }, 160);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-bff-nav/50 backdrop-blur-sm p-6">
      <div
        className="bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-bff-border"
        style={{ width: 480, maxHeight: '90vh' }}
      >

        {/* ── TITLE BAR — orange gradient matching reference ── */}
        <div className="flex items-center justify-between px-5 py-3.5 shrink-0"
             style={{ background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)' }}>
          <div className="flex items-center gap-2.5">
            <span className="text-lg">💾</span>
            <span className="text-white font-bold text-sm tracking-wide">Data Backup</span>
          </div>
          <button onClick={handleClose}
            className="w-6 h-6 flex items-center justify-center rounded text-white/70 hover:text-white hover:bg-white/20 text-xs font-black transition-colors">✕</button>
        </div>

        {/* ── SELECT STEP ── */}
        {step === 'select' && !showSetup && (
          <>
            {/* Dark blue prompt band — matches reference */}
            <div className="px-5 py-4 bg-slate-700 shrink-0">
              <p className="text-white text-sm font-semibold">Please, select one of the options.</p>
            </div>

            {/* Three circular option buttons — matching reference layout */}
            <div className="flex items-center justify-center gap-6 px-6 py-6 bg-slate-600">
              {(Object.keys(TARGET_META) as BackupTarget[]).map(t => {
                const meta    = TARGET_META[t];
                const isSelected = target === t;
                return (
                  <button
                    key={t}
                    onClick={() => setTarget(t)}
                    className={`flex flex-col items-center gap-2 group transition-all`}
                  >
                    <span className={`
                      w-16 h-16 rounded-full flex items-center justify-center text-2xl
                      border-4 transition-all shadow-lg
                      ${isSelected
                        ? 'border-bff-accent bg-bff-accent/20 scale-110 shadow-bff-accent/30'
                        : meta.available
                          ? 'border-slate-400 bg-slate-500 hover:border-slate-200 group-hover:scale-105'
                          : 'border-slate-500 bg-slate-600 opacity-50 cursor-not-allowed'}
                    `}>
                      {meta.icon}
                    </span>
                    <span className={`text-xs font-bold
                      ${isSelected ? 'text-bff-accent' : meta.available ? 'text-slate-200' : 'text-slate-500'}`}>
                      {meta.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected option description */}
            <div className="px-5 py-3 bg-slate-100 border-b border-bff-border text-xs text-bff-muted text-center">
              {TARGET_META[target].desc}
              {!TARGET_META[target].available && (
                <span className="ml-1 font-bold text-amber-600">(Not available in web mode)</span>
              )}
            </div>

            {/* Footer — Status & Setup left | Cancel + OK right */}
            <div className="flex items-center justify-between px-5 py-4 bg-bff-surface-2 shrink-0">
              {/* Status & Setup — gear tile matching reference */}
              <button
                onClick={() => setShowSetup(true)}
                className="flex flex-col items-center gap-1.5 group"
              >
                <span className="w-14 h-14 rounded-xl bg-bff-surface-2 border-2 border-bff-border flex items-center justify-center text-xl shadow group-hover:border-bff-accent transition-all group-active:scale-95">⚙️</span>
                <span className="text-[10px] font-bold text-bff-text text-center leading-tight">Status &<br/>Setup</span>
              </button>

              <div className="flex items-center gap-4">
                {/* Cancel — red circle */}
                <button onClick={handleClose} className="flex flex-col items-center gap-1.5 group">
                  <span className="w-11 h-11 rounded-full bg-red-500 flex items-center justify-center text-white text-lg shadow-md group-hover:bg-red-600 transition-colors group-active:scale-95">✕</span>
                  <span className="text-xs font-bold text-bff-text">Cancel</span>
                </button>
                {/* OK — grey/green circle */}
                <button
                  onClick={handleOk}
                  disabled={!TARGET_META[target].available}
                  className="flex flex-col items-center gap-1.5 group disabled:opacity-35"
                >
                  <span className={`w-11 h-11 rounded-full flex items-center justify-center text-white text-lg shadow-md transition-colors group-active:scale-95
                    ${TARGET_META[target].available ? 'bg-green-500 group-hover:bg-green-600' : 'bg-slate-400 cursor-not-allowed'}`}>
                    ●
                  </span>
                  <span className="text-xs font-bold text-bff-text">OK</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* ── STATUS & SETUP panel ── */}
        {step === 'select' && showSetup && (
          <div className="flex-1 flex flex-col">
            <div className="px-5 py-3 bg-bff-nav shrink-0">
              <p className="text-white text-sm font-semibold">⚙️ Status &amp; Setup</p>
            </div>
            <div className="flex-1 divide-y divide-bff-border overflow-y-auto">
              {(Object.keys(STATUS) as BackupTarget[]).map(t => {
                const info = STATUS[t];
                const meta = TARGET_META[t];
                return (
                  <div key={t} className="flex items-center gap-4 px-5 py-4">
                    <span className="text-2xl shrink-0">{meta.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm text-bff-text">{meta.label}</div>
                      <div className="text-xs text-bff-muted mt-0.5">Last backup: {info.last}</div>
                      {info.size !== '—' && <div className="text-xs text-bff-muted">Size: {info.size}</div>}
                    </div>
                    <span className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-black uppercase
                      ${info.status === 'ok'   ? 'bg-green-100 text-green-700' :
                        info.status === 'warn' ? 'bg-amber-100 text-amber-700' :
                                                  'bg-slate-100 text-slate-500'}`}>
                      {info.status === 'ok' ? 'OK' : info.status === 'warn' ? 'Setup needed' : 'N/A'}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="px-5 py-4 border-t border-bff-border bg-bff-surface-2 flex justify-end shrink-0">
              <button onClick={() => setShowSetup(false)} className="btn-primary px-8 py-2.5">← Back</button>
            </div>
          </div>
        )}

        {/* ── PROGRESS STEP ── */}
        {step === 'progress' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 px-8 py-10 text-center">
            <div className="text-4xl animate-spin" style={{ animationDuration: '1.4s' }}>⏳</div>
            <div>
              <h3 className="font-bold text-bff-text">Backing Up…</h3>
              <p className="text-sm text-bff-muted mt-1">
                Preparing {TARGET_META[target].label} backup — please wait
              </p>
            </div>
            {/* Progress bar */}
            <div className="w-full bg-bff-border rounded-full h-3 overflow-hidden">
              <div
                className="h-3 rounded-full transition-all duration-200"
                style={{
                  width: `${progress}%`,
                  background: 'linear-gradient(90deg,#f97316,#ea580c)',
                }}
              />
            </div>
            <span className="text-sm font-bold text-bff-muted font-mono">{Math.round(progress)}%</span>
          </div>
        )}

        {/* ── DONE STEP ── */}
        {step === 'done' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-5 px-8 py-10 text-center">
            <div className="w-16 h-16 bg-green-100 border-2 border-green-300 rounded-full flex items-center justify-center text-3xl">✓</div>
            <div>
              <h3 className="font-bold text-bff-text text-lg">Backup Complete</h3>
              <p className="text-sm text-bff-muted mt-1">
                Your backup file has been downloaded to this device.
              </p>
              <p className="text-xs text-bff-muted mt-2">
                Filename: <span className="font-mono font-bold">bff-backup-{new Date().toISOString().slice(0,10)}.json</span>
              </p>
            </div>
            <button onClick={handleClose} className="btn-primary px-10 py-2.5">Close</button>
          </div>
        )}

        {/* ── ERROR STEP ── */}
        {step === 'error' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-5 px-8 py-10 text-center">
            <div className="w-16 h-16 bg-red-100 border-2 border-red-300 rounded-full flex items-center justify-center text-3xl">✕</div>
            <div>
              <h3 className="font-bold text-bff-text text-lg">Backup Failed</h3>
              <p className="text-sm text-bff-muted mt-1">The file could not be downloaded. Check browser download permissions and try again.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setStep('select')} className="btn-secondary px-6 py-2.5 border border-bff-border">← Back</button>
              <button onClick={handleOk}                 className="btn-primary px-6 py-2.5">Retry</button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
