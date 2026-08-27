import React, { useState, useRef } from 'react';

/* ── types ─────────────────────────────────────────────────────────────────── */
type Tab = 'playback' | 'recording' | 'sounds' | 'communications';

interface AudioDevice {
  id: string;
  name: string;
  detail: string;
  status: 'default' | 'ready' | 'disabled';
  icon: string;
}

interface SoundEvent {
  id: string;
  label: string;
  category: string;
  enabled: boolean;
  sound: string;    // label shown in dropdown
  freq: number;     // Web Audio tone freq for test
  type: OscillatorType;
}

/* ── mock audio devices (mirrors reference) ─────────────────────────────────── */
const PLAYBACK_DEVICES: AudioDevice[] = [
  { id: 'speakers', name: 'Speakers',               detail: 'High Definition Audio · Default Device', status: 'default',  icon: '🔊' },
  { id: 'digital',  name: 'Digital Output (HDMI)',  detail: 'High Definition Audio · Ready',          status: 'ready',    icon: '🖥️' },
  { id: 'headset',  name: 'Headset / Headphones',   detail: 'USB Audio Device · Disconnected',        status: 'disabled', icon: '🎧' },
];

const RECORDING_DEVICES: AudioDevice[] = [
  { id: 'mic',   name: 'Microphone',          detail: 'High Definition Audio · Default Device', status: 'default',  icon: '🎤' },
  { id: 'line',  name: 'Line In',             detail: 'High Definition Audio · Ready',          status: 'ready',    icon: '🎚️' },
];

/* ── POS sound events ────────────────────────────────────────────────────────── */
const DEFAULT_SOUND_EVENTS: SoundEvent[] = [
  { id: 'new-ticket',   label: 'New Ticket Dropped',   category: 'Tickets',   enabled: true,  sound: 'Chime',        freq: 880,  type: 'sine'     },
  { id: 'payment-done', label: 'Payment Received',     category: 'Tickets',   enabled: true,  sound: 'Cash Register', freq: 660,  type: 'square'   },
  { id: 'ready',        label: 'Ticket Ready',         category: 'Tickets',   enabled: true,  sound: 'Ding',         freq: 1047, type: 'sine'     },
  { id: 'pickup',       label: 'Order Picked Up',      category: 'Tickets',   enabled: true,  sound: 'Soft Chime',   freq: 784,  type: 'sine'     },
  { id: 'error',        label: 'Error / Warning',      category: 'Alerts',    enabled: true,  sound: 'Buzz',         freq: 220,  type: 'sawtooth' },
  { id: 'access-deny',  label: 'Access Denied',        category: 'Alerts',    enabled: true,  sound: 'Low Beep',     freq: 180,  type: 'square'   },
  { id: 'login',        label: 'Staff Logged In',      category: 'System',    enabled: false, sound: 'Pop',          freq: 523,  type: 'sine'     },
  { id: 'logout',       label: 'Staff Logged Out',     category: 'System',    enabled: false, sound: 'Click',        freq: 440,  type: 'triangle' },
  { id: 'print',        label: 'Print Sent',           category: 'System',    enabled: false, sound: 'Swoosh',       freq: 600,  type: 'sine'     },
];

const SOUND_OPTIONS = ['Chime', 'Cash Register', 'Ding', 'Soft Chime', 'Buzz', 'Low Beep', 'Pop', 'Click', 'Swoosh', '(None)'];

/* ── Web Audio tone helper ───────────────────────────────────────────────────── */
function playTone(freq: number, type: OscillatorType = 'sine', durationMs = 220) {
  try {
    const ctx  = new AudioContext();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type      = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000 + 0.05);
  } catch {}
}

/* ── sub-components ─────────────────────────────────────────────────────────── */
function DeviceRow({
  device, selected, onSelect, onDefault,
}: {
  device: AudioDevice;
  selected: boolean;
  onSelect: () => void;
  onDefault: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={`w-full text-left flex items-center gap-4 px-4 py-3 border-b border-bff-border last:border-0 transition-colors
        ${selected ? 'bg-bff-accent/8 border-l-4 border-l-bff-accent' : 'hover:bg-bff-surface-2'}
        ${device.status === 'disabled' ? 'opacity-40' : ''}`}
    >
      {/* Icon + status badge */}
      <div className="relative shrink-0">
        <span className="text-3xl leading-none">{device.icon}</span>
        {device.status === 'default' && (
          <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full flex items-center justify-center text-[8px] text-white font-black">✓</span>
        )}
      </div>
      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className={`font-bold text-sm ${selected ? 'text-bff-nav' : 'text-bff-text'}`}>{device.name}</div>
        <div className="text-xs text-bff-muted mt-0.5">{device.detail}</div>
      </div>
      {/* Level bars (decorative, matching reference) */}
      <div className="flex items-end gap-0.5 shrink-0">
        {[3,5,7,5,4,6,4,3].map((h, i) => (
          <div key={i} className={`w-1 rounded-sm ${device.status !== 'disabled' ? 'bg-green-400' : 'bg-bff-border'}`}
               style={{ height: `${h * 2}px` }} />
        ))}
      </div>
    </button>
  );
}

/* ── main component ─────────────────────────────────────────────────────────── */
interface Props { isOpen: boolean; onClose: () => void; }

export function SoundModal({ isOpen, onClose }: Props) {
  const [tab,            setTab]           = useState<Tab>('playback');
  const [selectedPB,     setSelectedPB]    = useState('speakers');
  const [selectedRec,    setSelectedRec]   = useState('mic');
  const [masterVolume,   setMasterVolume]  = useState(75);
  const [events,         setEvents]        = useState<SoundEvent[]>(DEFAULT_SOUND_EVENTS);
  const [testingId,      setTestingId]     = useState<string | null>(null);

  if (!isOpen) return null;

  const handleTest = (ev: SoundEvent) => {
    setTestingId(ev.id);
    playTone(ev.freq, ev.type);
    setTimeout(() => setTestingId(null), 400);
  };

  const toggleEvent = (id: string) =>
    setEvents(evs => evs.map(e => e.id === id ? { ...e, enabled: !e.enabled } : e));

  const setEventSound = (id: string, sound: string) =>
    setEvents(evs => evs.map(e => e.id === id ? { ...e, sound } : e));

  const categories = [...new Set(events.map(e => e.category))];

  const TABS: { id: Tab; label: string }[] = [
    { id: 'playback',      label: 'Playback' },
    { id: 'recording',     label: 'Recording' },
    { id: 'sounds',        label: 'Sounds' },
    { id: 'communications',label: 'Communications' },
  ];

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-bff-nav/50 backdrop-blur-sm p-6">
      <div
        className="bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-bff-border"
        style={{ width: 660, maxHeight: '90vh' }}
      >

        {/* ── TITLE BAR ── */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-bff-nav shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="text-lg">🔊</span>
            <span className="text-white font-bold text-sm">Sound</span>
          </div>
          <button
            onClick={onClose}
            className="w-6 h-6 flex items-center justify-center rounded text-white/70 hover:text-white hover:bg-white/20 text-xs font-black transition-colors"
          >✕</button>
        </div>

        {/* ── TABS ── */}
        <div className="flex border-b border-bff-border bg-bff-surface-2 shrink-0 px-4 pt-3 gap-1">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 text-sm font-bold rounded-t-xl border-b-2 transition-colors
                ${tab === t.id
                  ? 'border-bff-accent bg-white text-bff-nav'
                  : 'border-transparent text-bff-muted hover:text-bff-text'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ── CONTENT ── */}
        <div className="flex-1 overflow-y-auto min-h-0">

          {/* ── PLAYBACK ── */}
          {tab === 'playback' && (
            <div className="flex flex-col h-full">
              <div className="px-5 py-3 border-b border-bff-border bg-bff-surface-2/50">
                <p className="text-sm text-bff-muted">Select a playback device below to modify its settings:</p>
              </div>

              {/* Master volume */}
              <div className="px-5 py-4 border-b border-bff-border flex items-center gap-4">
                <span className="text-xl shrink-0">🔊</span>
                <div className="flex-1">
                  <div className="flex justify-between mb-1">
                    <span className="text-xs font-bold text-bff-muted uppercase tracking-widest">Master Volume</span>
                    <span className="text-xs font-bold text-bff-text font-mono">{masterVolume}%</span>
                  </div>
                  <input
                    type="range" min={0} max={100} value={masterVolume}
                    onChange={e => setMasterVolume(Number(e.target.value))}
                    className="w-full accent-bff-accent h-2 cursor-pointer"
                  />
                </div>
                <button
                  onClick={() => playTone(880, 'sine', 300)}
                  className="shrink-0 btn-secondary px-3 py-1.5 text-xs border border-bff-border"
                >Test</button>
              </div>

              {/* Device list */}
              <div className="flex-1 overflow-y-auto divide-y divide-bff-border">
                {PLAYBACK_DEVICES.map(d => (
                  <DeviceRow
                    key={d.id} device={d}
                    selected={selectedPB === d.id}
                    onSelect={() => setSelectedPB(d.id)}
                    onDefault={() => setSelectedPB(d.id)}
                  />
                ))}
              </div>

              {/* Configure row — matches reference */}
              <div className="px-5 py-3 border-t border-bff-border bg-bff-surface-2/50 flex items-center gap-2 shrink-0">
                <button className="btn-secondary px-4 py-1.5 text-sm border border-bff-border" disabled>Configure</button>
                <button className="btn-secondary px-4 py-1.5 text-sm border border-bff-border" disabled>Set Default ▾</button>
                <button className="btn-secondary px-4 py-1.5 text-sm border border-bff-border" disabled>Properties</button>
              </div>
            </div>
          )}

          {/* ── RECORDING ── */}
          {tab === 'recording' && (
            <div className="flex flex-col h-full">
              <div className="px-5 py-3 border-b border-bff-border bg-bff-surface-2/50">
                <p className="text-sm text-bff-muted">Select a recording device below to modify its settings:</p>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-bff-border">
                {RECORDING_DEVICES.map(d => (
                  <DeviceRow
                    key={d.id} device={d}
                    selected={selectedRec === d.id}
                    onSelect={() => setSelectedRec(d.id)}
                    onDefault={() => setSelectedRec(d.id)}
                  />
                ))}
              </div>
              <div className="px-5 py-4 bg-bff-surface-2/50 border-t border-bff-border">
                <p className="text-xs text-bff-muted italic">Microphone input is not used in the current POS configuration.</p>
              </div>
              <div className="px-5 py-3 border-t border-bff-border bg-bff-surface-2/50 flex gap-2 shrink-0">
                <button className="btn-secondary px-4 py-1.5 text-sm border border-bff-border" disabled>Configure</button>
                <button className="btn-secondary px-4 py-1.5 text-sm border border-bff-border" disabled>Set Default ▾</button>
                <button className="btn-secondary px-4 py-1.5 text-sm border border-bff-border" disabled>Properties</button>
              </div>
            </div>
          )}

          {/* ── SOUNDS ── */}
          {tab === 'sounds' && (
            <div className="flex flex-col h-full">
              <div className="px-5 py-3 border-b border-bff-border bg-bff-surface-2/50">
                <p className="text-sm text-bff-muted">Configure which POS events play a sound and preview each tone:</p>
              </div>

              <div className="flex-1 overflow-y-auto">
                {categories.map(cat => (
                  <div key={cat}>
                    {/* Category header */}
                    <div className="sticky top-0 px-5 py-2 bg-bff-surface-2 border-y border-bff-border z-10">
                      <span className="text-[10px] font-black text-bff-muted uppercase tracking-widest">{cat}</span>
                    </div>
                    {/* Events in this category */}
                    {events.filter(e => e.category === cat).map(ev => (
                      <div
                        key={ev.id}
                        className={`flex items-center gap-4 px-5 py-3 border-b border-bff-border transition-colors
                          ${ev.enabled ? 'bg-white' : 'bg-bff-surface-2/40'}`}
                      >
                        {/* Toggle */}
                        <button
                          onClick={() => toggleEvent(ev.id)}
                          className={`relative w-10 h-5.5 rounded-full border-2 transition-all shrink-0
                            ${ev.enabled
                              ? 'bg-bff-accent border-bff-accent'
                              : 'bg-bff-border border-bff-border'}`}
                          style={{ height: 22, width: 40 }}
                        >
                          <span
                            className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all
                              ${ev.enabled ? 'left-5' : 'left-0.5'}`}
                          />
                        </button>

                        {/* Label */}
                        <span className={`flex-1 text-sm font-semibold ${ev.enabled ? 'text-bff-text' : 'text-bff-muted'}`}>
                          {ev.label}
                        </span>

                        {/* Sound picker */}
                        <select
                          value={ev.sound}
                          onChange={e => setEventSound(ev.id, e.target.value)}
                          disabled={!ev.enabled}
                          className="text-xs border border-bff-border rounded-lg px-2 py-1.5 bg-white outline-none focus:border-bff-accent disabled:opacity-40 cursor-pointer"
                        >
                          {SOUND_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>

                        {/* Test button */}
                        <button
                          onClick={() => handleTest(ev)}
                          disabled={!ev.enabled}
                          className={`shrink-0 w-16 py-1.5 rounded-lg text-xs font-bold border-2 transition-all disabled:opacity-30
                            ${testingId === ev.id
                              ? 'border-bff-accent bg-bff-accent text-white scale-95'
                              : 'border-bff-border bg-white text-bff-muted hover:border-bff-accent hover:text-bff-accent'}`}
                        >
                          {testingId === ev.id ? '♪' : 'Test'}
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── COMMUNICATIONS ── */}
          {tab === 'communications' && (
            <div className="flex flex-col items-center justify-center gap-5 px-10 py-14 text-center">
              <span className="text-5xl opacity-40">📞</span>
              <div>
                <p className="font-bold text-bff-text mb-1">Communications Audio</p>
                <p className="text-sm text-bff-muted">
                  Windows communications audio ducking is not applicable in the web POS.
                  Call-centre or VoIP ducking is controlled by the operating system and is not available to browser tabs.
                </p>
              </div>
              <div className="bg-bff-surface-2 border border-bff-border rounded-xl px-6 py-4 text-sm text-bff-muted w-full max-w-sm text-left">
                <p className="font-bold text-bff-text mb-2">When a communication is detected:</p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="comm" defaultChecked className="accent-bff-accent" />
                  <span>Do nothing</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* ── FOOTER — changes apply immediately; no pending Apply step */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-bff-border bg-bff-surface-2 shrink-0">
          <p className="text-xs text-bff-muted italic">Changes apply immediately.</p>
          <button onClick={onClose} className="btn-primary px-8 py-2 text-sm">Done</button>
        </div>
      </div>
    </div>
  );
}
