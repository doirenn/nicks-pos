import React, { useEffect, useState, useMemo } from 'react';
import { useLocation } from 'wouter';
import { useListTickets } from '@workspace/api-client-react';

type InventoryStatus = 'unscanned' | 'found' | 'wrong-rack' | 'unknown' | 'missing';

interface ScannedTicket {
  ticketId: number;
  ticketNumber: string;
  status: InventoryStatus;
  scannedRack?: string;
  expectedRack?: string;
  customerName?: string;
  readyDate?: string;
}

const INVENTORY_STATUSES: InventoryStatus[] = [
  'unscanned',
  'found',
  'wrong-rack',
  'unknown',
  'missing',
];

interface PersistedInventorySession {
  date: string;
  startedAt: string;
  scanned: Array<[number, ScannedTicket]>;
}

const INVENTORY_SESSION_STORAGE_KEY = 'bff-inventory-session';

function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isScannedTicket(value: unknown): value is ScannedTicket {
  if (!value || typeof value !== 'object') return false;

  const ticket = value as Partial<ScannedTicket>;
  return (
    typeof ticket.ticketId === 'number' &&
    typeof ticket.ticketNumber === 'string' &&
    INVENTORY_STATUSES.includes(ticket.status as InventoryStatus)
  );
}

function createSessionState(): { scanned: Map<number, ScannedTicket>; startedAt: string } {
  const fallback = {
    scanned: new Map<number, ScannedTicket>(),
    startedAt: new Date().toISOString(),
  };

  try {
    const stored = window.localStorage.getItem(INVENTORY_SESSION_STORAGE_KEY);
    if (!stored) return fallback;

    const parsed = JSON.parse(stored) as Partial<PersistedInventorySession>;
    if (parsed.date !== getLocalDateKey()) {
      window.localStorage.removeItem(INVENTORY_SESSION_STORAGE_KEY);
      return fallback;
    }

    if (!parsed.startedAt || !Array.isArray(parsed.scanned)) return fallback;

    const scanned = new Map<number, ScannedTicket>(
      parsed.scanned.flatMap((entry): Array<[number, ScannedTicket]> => {
        if (!Array.isArray(entry)) return [];
        const [ticketId, ticket] = entry;
        if (
          typeof ticketId !== 'number' ||
          !Number.isFinite(ticketId) ||
          !isScannedTicket(ticket) ||
          ticket.ticketId !== ticketId
        ) {
          return [];
        }
        return [[ticketId, ticket]];
      }),
    );
    return { scanned, startedAt: parsed.startedAt };
  } catch {
    // A malformed or unavailable browser storage entry should not block inventory work.
    try {
      window.localStorage.removeItem(INVENTORY_SESSION_STORAGE_KEY);
    } catch {
      // localStorage may be unavailable or blocked by the browser.
    }
    return fallback;
  }
}

const STATUS_META: Record<InventoryStatus, { label: string; color: string; bg: string; border: string }> = {
  unscanned:   { label: 'Unscanned',   color: 'text-bff-muted',   bg: 'bg-gray-50',   border: 'border-gray-200' },
  found:       { label: 'In Store ✓',  color: 'text-green-700',   bg: 'bg-green-50',  border: 'border-green-200' },
  'wrong-rack':{ label: 'Wrong Rack',  color: 'text-yellow-700',  bg: 'bg-yellow-50', border: 'border-yellow-200' },
  unknown:     { label: 'Unknown',     color: 'text-orange-700',  bg: 'bg-orange-50', border: 'border-orange-200' },
  missing:     { label: 'Missing',     color: 'text-red-700',     bg: 'bg-red-50',    border: 'border-red-200' },
};

export default function Inventory() {
  const [, setLocation] = useLocation();
  const { data: tickets = [], isLoading } = useListTickets({ status: 'open' });

  const [scanInput, setScanInput] = useState('');
  const [rackInput, setRackInput] = useState('');
  const [{ scanned: initialScanned, startedAt: initialStartedAt }] = useState(createSessionState);
  const [scanned, setScanned] = useState<Map<number, ScannedTicket>>(initialScanned);
  const [activeFilter, setActiveFilter] = useState<InventoryStatus | 'all'>('all');
  const [writeOffModal, setWriteOffModal] = useState<ScannedTicket | null>(null);
  const [sessionStartedAt, setSessionStartedAt] = useState(initialStartedAt);
  const [scanError, setScanError] = useState('');
  const [writeOffConfirmed, setWriteOffConfirmed] = useState(false);

  useEffect(() => {
    if (tickets.length > 0 && tickets.every(ticket => scanned.has(ticket.id))) {
      try {
        window.localStorage.removeItem(INVENTORY_SESSION_STORAGE_KEY);
      } catch {
        // The completed session is still valid in memory if storage is unavailable.
      }
      return;
    }

    const persistedSession: PersistedInventorySession = {
      date: getLocalDateKey(),
      startedAt: sessionStartedAt,
      scanned: Array.from(scanned.entries()),
    };

    try {
      window.localStorage.setItem(
        INVENTORY_SESSION_STORAGE_KEY,
        JSON.stringify(persistedSession),
      );
    } catch {
      // Inventory scanning remains usable if browser storage is unavailable or full.
    }
  }, [scanned, sessionStartedAt, tickets]);

  // Build lookup by ticket number
  const ticketByNumber = useMemo(() => {
    const map = new Map<string, typeof tickets[0]>();
    tickets.forEach(t => map.set(String(t.ticketNo ?? (t as { ticketNumber?: string }).ticketNumber ?? t.id), t));
    return map;
  }, [tickets]);

  const handleScan = () => {
    const raw = scanInput.trim();
    if (!raw) return;

    setScanError('');
    const ticket = ticketByNumber.get(raw);
    if (!ticket) {
      setScanError(`Ticket #${raw} was not found in open tickets. Check the number and try again.`);
      setScanInput('');
      return;
    }

    const expectedRack = (ticket as any).rackNumber ?? '';
    const scannedRack = rackInput.trim() || expectedRack;
    const status: InventoryStatus =
      scannedRack && expectedRack && scannedRack !== expectedRack ? 'wrong-rack' : 'found';

    setScanned(prev => {
      const next = new Map(prev);
      next.set(ticket.id, {
        ticketId: ticket.id,
        ticketNumber: raw,
        status,
        scannedRack: scannedRack || undefined,
        expectedRack: expectedRack || undefined,
        customerName: (ticket as any).customerName ?? undefined,
        readyDate: (ticket as any).readyDate ?? undefined,
      });
      return next;
    });
    setScanInput('');
    setRackInput('');
    setScanError('');
  };

  const markStatus = (id: number, status: InventoryStatus) => {
    setScanned(prev => {
      const next = new Map(prev);
      const existing = next.get(id);
      if (existing) next.set(id, { ...existing, status });
      return next;
    });
  };

  const clearSession = () => {
    try {
      window.localStorage.removeItem(INVENTORY_SESSION_STORAGE_KEY);
    } catch {
      // The in-memory session can still be reset if storage is unavailable.
    }
    setScanned(new Map());
    setSessionStartedAt(new Date().toISOString());
    setActiveFilter('all');
    setScanInput('');
    setRackInput('');
    setScanError('');
    setWriteOffModal(null);
    setWriteOffConfirmed(false);
  };

  const closeWriteOffModal = () => {
    setWriteOffModal(null);
    setWriteOffConfirmed(false);
  };

  // Tickets not yet scanned
  const unscannedTickets: ScannedTicket[] = tickets
    .filter(t => !scanned.has(t.id))
    .map(t => ({
      ticketId: t.id,
      ticketNumber: String(t.ticketNo ?? (t as { ticketNumber?: string }).ticketNumber ?? t.id),
      status: 'unscanned' as InventoryStatus,
      expectedRack: (t as any).rackNumber ?? undefined,
      customerName: (t as any).customerName ?? undefined,
      readyDate: (t as any).readyDate ?? undefined,
    }));

  const allRows: ScannedTicket[] = [
    ...Array.from(scanned.values()),
    ...unscannedTickets,
  ];

  const filtered = activeFilter === 'all' ? allRows : allRows.filter(r => r.status === activeFilter);

  const counts = {
    total: allRows.length,
    found: allRows.filter(r => r.status === 'found').length,
    'wrong-rack': allRows.filter(r => r.status === 'wrong-rack').length,
    unknown: allRows.filter(r => r.status === 'unknown').length,
    missing: allRows.filter(r => r.status === 'missing').length,
    unscanned: unscannedTickets.length,
  };

  return (
    <div className="p-6 flex flex-col gap-5 h-full max-w-6xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-3xl">📦</span>
          <div>
            <h1 className="text-2xl font-bold text-bff-text">Physical Inventory</h1>
            <p className="text-bff-muted text-sm font-medium">
              Session started: {new Date(sessionStartedAt).toLocaleString()}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <button onClick={clearSession} className="btn-secondary px-4 py-2 flex-1 sm:flex-none">
            Clear / Start New Session
          </button>
          <button onClick={() => setLocation('/management')} className="btn-secondary px-5 py-2 flex-1 sm:flex-none">← Management</button>
        </div>
      </div>

      {/* Scan bar */}
      <div className="card border border-bff-border p-5 flex flex-col sm:flex-row gap-4 items-stretch sm:items-end shrink-0">
        <div className="flex flex-col gap-1.5 flex-1">
          <label className="text-xs font-bold text-bff-muted uppercase tracking-wide">Scan / Enter Ticket Number</label>
          <input
            type="text"
            value={scanInput}
            onChange={e => setScanInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleScan()}
            placeholder="Ticket number (e.g. 1042)"
            autoFocus
            className="border border-bff-border rounded-lg px-4 py-2.5 font-mono text-lg focus:outline-none focus:ring-2 focus:ring-bff-accent"
          />
        </div>
        <div className="flex flex-col gap-1.5 w-44">
          <label className="text-xs font-bold text-bff-muted uppercase tracking-wide">Rack (optional)</label>
          <input
            type="text"
            value={rackInput}
            onChange={e => setRackInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleScan()}
            placeholder="e.g. A-12"
            className="border border-bff-border rounded-lg px-4 py-2.5 font-mono focus:outline-none focus:ring-2 focus:ring-bff-accent"
          />
        </div>
        <button onClick={handleScan} className="btn-primary px-8 py-2.5 text-base">
          ✓ Scan
        </button>
      </div>

      {/* Scan error */}
      {scanError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 flex items-center gap-2 shrink-0"
        >
          <span className="shrink-0">✕</span>
          <span className="flex-1">{scanError}</span>
          <button
            onClick={() => setScanError('')}
            className="ml-auto text-red-400 hover:text-red-600 font-bold shrink-0"
            aria-label="Dismiss scan error"
          >×</button>
        </div>
      )}

      {/* Stats bar */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 shrink-0">
        {([
          ['found', '✅', 'In Store'],
          ['wrong-rack', '⚠️', 'Wrong Rack'],
          ['unknown', '❓', 'Unknown'],
          ['missing', '🚨', 'Missing'],
          ['unscanned', '⬜', 'Unscanned'],
        ] as const).map(([key, icon, label]) => {
          const meta = key === 'unscanned'
            ? { color: 'text-bff-muted', bg: 'bg-gray-50', border: 'border-gray-200' }
            : STATUS_META[key as InventoryStatus];
          return (
            <button
              key={key}
              onClick={() => setActiveFilter(activeFilter === key ? 'all' : key as InventoryStatus)}
              className={`card border p-4 flex flex-col items-center gap-1 transition-all ${meta.border} ${meta.bg} ${activeFilter === key ? 'ring-2 ring-bff-nav' : 'hover:shadow-md'}`}
            >
              <span className="text-2xl">{icon}</span>
              <span className={`text-2xl font-bold font-mono ${meta.color}`}>{counts[key]}</span>
              <span className={`text-xs font-bold ${meta.color}`}>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="card border border-bff-border flex-1 overflow-hidden flex flex-col">
        <div className="overflow-x-auto flex-1 flex flex-col">
          <div className="min-w-[700px] flex-1 flex flex-col">
            <div className="grid grid-cols-6 gap-3 px-5 py-3 bg-bff-surface-2 border-b border-bff-border text-xs font-bold text-bff-muted uppercase tracking-wide items-center">
              <span>Ticket #</span>
              <span className="col-span-2">Customer</span>
              <span>Expected Rack</span>
              <span>Scanned Rack</span>
              <span>Status / Action</span>
            </div>

            <div className="overflow-y-auto flex-1">
              {isLoading ? (
                <div className="text-center text-bff-muted font-medium py-12">Loading tickets…</div>
              ) : filtered.length === 0 ? (
                <div className="text-center text-bff-muted font-medium py-12">
                  {activeFilter !== 'all' ? `No ${STATUS_META[activeFilter as InventoryStatus]?.label ?? activeFilter} tickets.` : 'No open tickets in the system.'}
                </div>
              ) : (
                filtered.map((row, i) => {
                  const meta = STATUS_META[row.status];
                  return (
                    <div
                      key={row.ticketId}
                      className={`grid grid-cols-6 gap-3 px-5 py-3 border-b border-bff-border last:border-0 items-center ${i % 2 === 0 ? 'bg-white' : 'bg-bff-surface-2'}`}
                    >
                      <span className="font-mono font-bold text-bff-nav">#{row.ticketNumber}</span>
                      <span className="col-span-2 text-bff-text font-medium">{row.customerName ?? '—'}</span>
                      <span className="font-mono text-bff-muted text-sm">{row.expectedRack ?? '—'}</span>
                      <span className={`font-mono text-sm font-bold ${row.scannedRack && row.expectedRack && row.scannedRack !== row.expectedRack ? 'text-yellow-600' : 'text-bff-muted'}`}>
                        {row.scannedRack ?? '—'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${meta.bg} ${meta.color} ${meta.border} shrink-0`}>
                          {meta.label}
                        </span>
                        {/* Quick mark buttons for scanned items */}
                        {row.status !== 'unscanned' && (
                          <div className="flex gap-1">
                            {row.status !== 'missing' && (
                              <button
                                onClick={() => markStatus(row.ticketId, 'missing')}
                                title="Mark as Missing"
                                className="text-xs px-1.5 py-0.5 rounded border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                              >🚨</button>
                            )}
                            {row.status !== 'unknown' && (
                              <button
                                onClick={() => markStatus(row.ticketId, 'unknown')}
                                title="Mark as Unknown"
                                className="text-xs px-1.5 py-0.5 rounded border border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100"
                              >❓</button>
                            )}
                            {row.status !== 'found' && (
                              <button
                                onClick={() => markStatus(row.ticketId, 'found')}
                                title="Mark as Found"
                                className="text-xs px-1.5 py-0.5 rounded border border-green-200 bg-green-50 text-green-600 hover:bg-green-100"
                              >✓</button>
                            )}
                          </div>
                        )}
                        {row.status === 'missing' && (
                          <button
                            onClick={() => setWriteOffModal(row)}
                            className="text-xs px-2 py-0.5 rounded border border-red-300 bg-red-100 text-red-700 font-bold hover:bg-red-200 shrink-0"
                          >Write-off</button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-bff-border bg-bff-surface-2 flex justify-between font-bold text-sm text-bff-muted">
          <span>
            {activeFilter === 'all' ? `${allRows.length} total open tickets` : `Showing ${filtered.length} of ${allRows.length}`}
          </span>
          <span>
            Progress: {counts.found + counts['wrong-rack'] + counts.unknown + counts.missing} / {counts.total} scanned
          </span>
        </div>
      </div>

      {/* Write-off modal */}
      {writeOffModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[440px] p-7 flex flex-col gap-5">
            {!writeOffConfirmed ? (
              <>
                <h3 className="text-xl font-bold text-bff-text">Write-Off Ticket</h3>
                <p className="text-bff-muted">
                  Are you sure you want to write off Ticket{' '}
                  <span className="font-bold font-mono">#{writeOffModal.ticketNumber}</span>
                  {writeOffModal.customerName ? ` (${writeOffModal.customerName})` : ''}?
                  This marks the ticket as permanently lost and removes it from active inventory.
                </p>
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700 font-medium">
                  ⚠️ This action cannot be undone. A manager should authorize write-offs.
                </div>
                <div className="flex gap-3 justify-end">
                  <button onClick={closeWriteOffModal} className="btn-secondary px-6 py-2">Cancel</button>
                  <button
                    onClick={() => {
                      markStatus(writeOffModal.ticketId, 'missing');
                      setWriteOffConfirmed(true);
                    }}
                    className="bg-red-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-red-700 transition-colors"
                  >
                    Confirm Write-Off
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col items-center gap-4 text-center py-2">
                  <span className="text-5xl">🚨</span>
                  <div>
                    <p className="text-lg font-bold text-bff-text">
                      Ticket #{writeOffModal.ticketNumber} flagged for write-off
                    </p>
                    <p className="text-sm text-bff-muted mt-2 leading-relaxed">
                      The ticket has been marked as missing in this session.
                      Please contact a manager to complete the write-off and update the permanent record.
                    </p>
                  </div>
                </div>
                <button onClick={closeWriteOffModal} className="btn-primary px-8 py-2.5">
                  Done
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
