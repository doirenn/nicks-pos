import React, { useRef, useState } from 'react';
import { TouchInput } from '@/components/TouchInput';
import { useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { Ticket } from '@/store';
import {
  useListTickets,
  useGetTicket,
  useUpdateTicket,
  getGetTicketQueryKey,
  getListTicketsQueryKey,
} from '@workspace/api-client-react';
import { ResultsTable } from '@/components/ResultsTable';
import { ReceiptPrint } from '@/components/PrintTemplates';
import { printElement } from '@/lib/print';
import { q } from '@/lib/queryEnabled';

const SEARCH_MODES = ['Ticket No', 'Tag No', 'Rack No', 'Customer No', 'Label No'] as const;
type SearchMode = typeof SEARCH_MODES[number];

// ── tiny inline modal ─────────────────────────────────────────────────────────
function ConfirmModal({
  isOpen,
  title,
  body,
  confirmLabel,
  confirmClassName,
  onConfirm,
  onCancel,
  isPending,
}: {
  isOpen: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  confirmClassName?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isPending?: boolean;
}) {
  if (!isOpen) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 flex flex-col gap-4">
        <h2 className="text-lg font-bold text-bff-text">{title}</h2>
        <div className="text-sm text-bff-muted">{body}</div>
        <div className="flex gap-3 mt-2">
          <button
            onClick={onCancel}
            disabled={isPending}
            className="flex-1 btn-secondary py-2.5 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            autoFocus
            data-testid="btn-confirm-action"
            onClick={onConfirm}
            disabled={isPending}
            className={`flex-1 py-2.5 rounded-xl font-bold transition-colors disabled:opacity-50 ${confirmClassName ?? 'btn-primary'}`}
          >
            {isPending ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── detail view modal ─────────────────────────────────────────────────────────
function TicketDetailModal({
  isOpen,
  ticketId,
  onClose,
}: {
  isOpen: boolean;
  ticketId: number | null;
  onClose: () => void;
}) {
  const { data: ticket, isLoading } = useGetTicket(ticketId ?? 0, {
    query: { enabled: isOpen && !!ticketId, queryKey: getGetTicketQueryKey(ticketId ?? 0) },
  });

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ticket Detail"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-bff-nav text-white px-5 py-4 flex justify-between items-center shrink-0">
          <h2 className="font-bold text-base">
            Ticket Detail {ticket?.ticketNo ? `— ${ticket.ticketNo}` : ''}
          </h2>
          <button onClick={onClose} className="text-white/70 hover:text-white text-2xl leading-none">&times;</button>
        </div>

        <div className="overflow-y-auto flex-1">
          {isLoading ? (
            <div className="flex items-center justify-center py-16 text-bff-muted">
              <div className="w-8 h-8 border-4 border-bff-accent border-t-transparent rounded-full animate-spin" />
            </div>
          ) : !ticket ? (
            <div className="py-12 text-center text-bff-muted italic">Ticket not found.</div>
          ) : (
            <div className="p-5 flex flex-col gap-4">
              {/* Meta grid */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ['Ticket No', ticket.ticketNo],
                  ['Status', ticket.status.toUpperCase()],
                  ['Ready Date', ticket.readyDate ?? '—'],
                  ['Rack No', ticket.rackNo ?? '—'],
                  ['Pieces', String(ticket.pieces)],
                  ['Drop Off', new Date(ticket.createdAt).toLocaleDateString()],
                ].map(([label, val]) => (
                  <div key={label}>
                    <div className="text-[10px] font-bold text-bff-muted uppercase tracking-widest mb-0.5">{label}</div>
                    <div className="font-semibold text-bff-text bg-bff-surface-2 border border-bff-border rounded-lg px-2.5 py-1.5">{val}</div>
                  </div>
                ))}
              </div>

              {/* Customer */}
              {ticket.customer && (
                <div>
                  <div className="text-[10px] font-bold text-bff-muted uppercase tracking-widest mb-1">Customer</div>
                  <div className="font-semibold text-bff-text bg-bff-surface-2 border border-bff-border rounded-lg px-2.5 py-1.5">
                    {ticket.customer.firstName} {ticket.customer.lastName}
                    {ticket.customer.acctNo && <span className="text-bff-muted ml-2 font-mono text-xs">#{ticket.customer.acctNo}</span>}
                  </div>
                </div>
              )}

              {/* Items */}
              {(ticket.items ?? []).length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-bff-muted uppercase tracking-widest mb-2">Items</div>
                  <table className="w-full text-xs border border-bff-border rounded-lg overflow-hidden">
                    <thead className="bg-bff-surface-2 text-bff-muted font-bold uppercase">
                      <tr>
                        <th className="px-3 py-1.5 text-left">Service</th>
                        <th className="px-3 py-1.5 text-left">Description</th>
                        <th className="px-3 py-1.5 text-right">Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(ticket.items ?? []).map((item: any, i: number) => (
                        <tr key={i} className="border-t border-bff-border">
                          <td className="px-3 py-1.5 font-bold">{item.serviceCode}</td>
                          <td className="px-3 py-1.5">{item.description}</td>
                          <td className="px-3 py-1.5 text-right font-mono">${Number(item.price).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Totals */}
              <div className="border-t border-bff-border pt-3 text-sm space-y-1">
                {[
                  ['Subtotal', `$${Number(ticket.subtotal ?? 0).toFixed(2)}`],
                  ['Discount', `$${Number(ticket.discount ?? 0).toFixed(2)}`],
                  ['Tax', `$${Number(ticket.tax ?? 0).toFixed(2)}`],
                  ['Total', `$${Number(ticket.total ?? 0).toFixed(2)}`],
                  ['Balance', `$${Number(ticket.balance ?? 0).toFixed(2)}`],
                ].map(([label, val]) => (
                  <div key={label} className="flex justify-between text-bff-muted">
                    <span>{label}:</span>
                    <span className="font-mono font-semibold">{val}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-bff-border shrink-0">
          <button onClick={onClose} className="btn-secondary w-full py-2.5">Close</button>
        </div>
      </div>
    </div>
  );
}

// ── main component ────────────────────────────────────────────────────────────
export default function TicketSearch() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [searchMode, setSearchMode] = useState<SearchMode>('Ticket No');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterParams, setFilterParams] = useState<any>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);

  // action feedback
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // modal state
  const [showDetailView, setShowDetailView] = useState(false);
  const [showVoidConfirm, setShowVoidConfirm] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);

  const { data: results = [], isLoading } = useListTickets(filterParams, { query: q({ enabled: !!filterParams }) });
  const updateTicket = useUpdateTicket();

  const printContainerRef = useRef<HTMLDivElement>(null);
  const selectedTicket = results.find((t: Ticket) => t.id === selectedTicketId) ?? null;

  const handleSearch = () => {
    if (!searchQuery.trim()) return;
    const q = searchQuery.trim();
    setActionError(null);
    setActionSuccess(null);
    if (searchMode === 'Ticket No') setFilterParams({ ticketNo: q });
    else if (searchMode === 'Label No') setFilterParams({ ticketNo: q }); // label carries ticket no
    else if (searchMode === 'Customer No') setFilterParams({ customerId: Number(q) });
    else if (searchMode === 'Rack No') setFilterParams({ rackNo: q });
    else setFilterParams({ ticketNo: q });
    setSelectedTicketId(null);
  };

  const handleTodaysTickets = () => {
    setFilterParams({ today: true });
    setSelectedTicketId(null);
    setSearchQuery('');
    setActionError(null);
    setActionSuccess(null);
  };

  const handleViewCustomer = () => {
    const t = results.find((ticket: Ticket) => ticket.id === selectedTicketId);
    if (t?.customerId) setLocation(`/customer-detail?customerId=${t.customerId}&from=/ticket-search`);
  };

  const handlePrintTicket = () => {
    if (!printContainerRef.current || !selectedTicket) return;
    printElement(printContainerRef.current, 'receipt');
  };

  // ── View History: navigate to customer detail ticket list
  const handleViewHistory = () => {
    const t = results.find((ticket: Ticket) => ticket.id === selectedTicketId);
    if (!t) return;
    if (t.customerId) {
      setLocation(`/customer-detail?customerId=${t.customerId}&from=/ticket-search`);
    } else {
      setActionError('This ticket has no linked customer.');
    }
  };

  // ── Extract server error message from ApiError
  function extractServerError(error: unknown, fallback: string): string {
    const errData = (error as { data?: { error?: string } })?.data?.error;
    return errData ?? fallback;
  }

  // ── Void
  const handleVoidConfirm = () => {
    if (!selectedTicketId) return;
    updateTicket.mutate(
      { id: selectedTicketId, data: { status: 'void' } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetTicketQueryKey(selectedTicketId) });
          queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
          setShowVoidConfirm(false);
          setSelectedTicketId(null);
          setActionError(null);
          setActionSuccess(`Ticket voided successfully.`);
          // refetch current search
          if (filterParams) setFilterParams({ ...filterParams });
        },
        onError: (error) => {
          setShowVoidConfirm(false);
          setActionError(extractServerError(error, 'Unable to void ticket. Please try again.'));
        },
      },
    );
  };

  // ── Close Ticket
  const handleCloseConfirm = () => {
    if (!selectedTicketId) return;
    updateTicket.mutate(
      { id: selectedTicketId, data: { status: 'closed' } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetTicketQueryKey(selectedTicketId) });
          queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
          setShowCloseConfirm(false);
          setSelectedTicketId(null);
          setActionError(null);
          setActionSuccess('Ticket closed successfully.');
          if (filterParams) setFilterParams({ ...filterParams });
        },
        onError: (error) => {
          setShowCloseConfirm(false);
          setActionError(extractServerError(error, 'Unable to close ticket. Please try again.'));
        },
      },
    );
  };

  const ticketColumns = [
    { header: 'Ticket', accessor: 'ticketNo' as keyof Ticket },
    { header: 'Date', accessor: (row: Ticket) => new Date(row.createdAt).toLocaleDateString() },
    { header: 'Ready', accessor: (row: Ticket) => row.readyDate || '—' },
    { header: 'Status', accessor: (row: Ticket) => (
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        row.status === 'closed' ? 'badge-success' :
        row.status === 'open'   ? 'badge-info' : 'badge-muted'
      }`}>{row.status}</span>
    )},
    { header: 'Pieces', accessor: 'pieces' as keyof Ticket },
    { header: 'Total', accessor: (row: Ticket) => `$${row.total.toFixed(2)}` },
    { header: 'Customer', accessor: (row: Ticket) =>
      row.customer ? `${row.customer.firstName} ${row.customer.lastName}` : '—'
    },
    { header: 'Actions', accessor: (_row: Ticket) => (
      <span className="text-bff-accent-dark text-xs font-medium cursor-pointer hover:underline">View</span>
    )},
  ];

  return (
    <div className="flex flex-col h-full gap-0">
      {/* Hidden print container — rendered into a new window on print */}
      <div ref={printContainerRef} style={{ display: 'none' }}>
        <ReceiptPrint ticket={selectedTicket} />
      </div>

      {/* Search bar */}
      <div className="card mx-6 mt-6 mb-4 p-5 shrink-0">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-2xl">🔍</span>
          <h2 className="text-xl font-bold text-bff-text">Ticket Search</h2>
        </div>

        {/* Mode pills */}
        <div className="flex flex-wrap gap-2 mb-4">
          {SEARCH_MODES.map(mode => (
            <button
              key={mode}
              onClick={() => setSearchMode(mode)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                searchMode === mode
                  ? 'bg-bff-nav text-white'
                  : 'border border-bff-border text-bff-muted hover:border-bff-nav hover:text-bff-text'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* Input row */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <TouchInput
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onEnterSubmit={handleSearch}
            placeholder={`Search by ${searchMode}...`}
            label={`Search by ${searchMode}`}
            className="w-full sm:flex-1 rounded-xl border border-bff-border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent"
          />
          <div className="flex gap-3">
            <button onClick={handleSearch} disabled={isLoading} className="btn-primary flex-1 sm:px-6 shrink-0">
              {isLoading ? 'Searching…' : 'Search'}
            </button>
            <button onClick={handleTodaysTickets} className="btn-secondary flex-1 sm:px-5 shrink-0">
              Today's Tickets
            </button>
          </div>
        </div>
      </div>

      {/* Inline feedback banners */}
      {actionError && (
        <div
          role="alert"
          data-testid="ticket-search-error"
          className="mx-6 mb-2 px-4 py-3 bg-red-50 border border-red-300 text-red-700 rounded-xl text-sm font-medium flex items-center justify-between gap-3"
        >
          <span>⚠️ {actionError}</span>
          <button onClick={() => setActionError(null)} className="text-red-400 hover:text-red-600 text-lg leading-none">×</button>
        </div>
      )}
      {actionSuccess && (
        <div
          role="status"
          data-testid="ticket-search-success"
          className="mx-6 mb-2 px-4 py-3 bg-green-50 border border-green-300 text-green-700 rounded-xl text-sm font-medium flex items-center justify-between gap-3"
        >
          <span>✓ {actionSuccess}</span>
          <button onClick={() => setActionSuccess(null)} className="text-green-400 hover:text-green-600 text-lg leading-none">×</button>
        </div>
      )}

      {/* Results */}
      <div className="flex-1 min-h-0 px-4 md:px-6">
        <div className="card h-full flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-bff-border shrink-0">
            <span className="font-semibold text-bff-text">Results</span>
            <span className="badge-muted">{results.length}</span>
          </div>
          {isLoading ? (
            <div className="flex items-center justify-center flex-1 text-bff-muted font-medium">Searching…</div>
          ) : (
            <div className="flex-1 overflow-x-auto">
              <div className="min-w-[600px] h-full">
                <ResultsTable
                  columns={ticketColumns}
                  data={results}
                  keyExtractor={t => t.id.toString()}
                  selectedKey={selectedTicketId?.toString()}
                  onSelect={t => setSelectedTicketId(t.id)}
                  height="h-full"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action bar */}
      <div className="px-6 py-4 flex flex-wrap gap-2 shrink-0">
        <button
          data-testid="btn-view-customer"
          onClick={handleViewCustomer}
          disabled={!selectedTicketId}
          className="btn-secondary px-4 py-2 text-sm disabled:opacity-40"
        >
          View Customer
        </button>
        <button
          data-testid="btn-view-history"
          onClick={handleViewHistory}
          disabled={!selectedTicketId}
          className="btn-secondary px-4 py-2 text-sm disabled:opacity-40"
        >
          View History
        </button>
        <button
          data-testid="btn-edit-ticket"
          onClick={() => selectedTicketId && setLocation(`/edit-ticket?ticketId=${selectedTicketId}&from=/ticket-search`)}
          disabled={!selectedTicketId}
          className="btn-secondary px-4 py-2 text-sm disabled:opacity-40"
        >
          Edit Ticket
        </button>
        <button
          data-testid="btn-detail-view"
          onClick={() => { if (selectedTicketId) setShowDetailView(true); }}
          disabled={!selectedTicketId}
          className="btn-secondary px-4 py-2 text-sm disabled:opacity-40"
        >
          Detail View
        </button>
        <button
          data-testid="btn-print-ticket"
          onClick={handlePrintTicket}
          disabled={!selectedTicketId}
          className="btn-primary px-4 py-2 text-sm disabled:opacity-40"
        >
          🖨️ Print Ticket
        </button>
        <div className="grow" />
        <button
          data-testid="btn-void-ticket"
          onClick={() => { if (selectedTicketId) { setActionError(null); setActionSuccess(null); setShowVoidConfirm(true); } }}
          disabled={!selectedTicketId}
          className="btn-danger px-5 py-2 text-sm disabled:opacity-40"
        >
          Void
        </button>
        <button
          data-testid="btn-close-ticket"
          onClick={() => { if (selectedTicketId) { setActionError(null); setActionSuccess(null); setShowCloseConfirm(true); } }}
          disabled={!selectedTicketId}
          className="btn-accent px-5 py-2 text-sm disabled:opacity-40"
        >
          Close Ticket
        </button>
      </div>

      {/* ── Detail View modal ── */}
      <TicketDetailModal
        isOpen={showDetailView}
        ticketId={selectedTicketId}
        onClose={() => setShowDetailView(false)}
      />

      {/* ── Void confirmation ── */}
      <ConfirmModal
        isOpen={showVoidConfirm}
        title="Void Ticket?"
        body={
          <span>
            This will mark ticket{' '}
            <span className="font-mono font-bold text-orange-600">{selectedTicket?.ticketNo}</span>{' '}
            as voided. This action cannot be undone.
          </span>
        }
        confirmLabel="Void Ticket"
        confirmClassName="bg-red-600 border-2 border-red-400 text-white font-bold rounded-xl hover:bg-red-700"
        onConfirm={handleVoidConfirm}
        onCancel={() => setShowVoidConfirm(false)}
        isPending={updateTicket.isPending}
      />

      {/* ── Close confirmation ── */}
      <ConfirmModal
        isOpen={showCloseConfirm}
        title="Close Ticket?"
        body={
          <span>
            Mark ticket{' '}
            <span className="font-mono font-bold text-bff-text">{selectedTicket?.ticketNo}</span>{' '}
            as closed? The customer's balance will remain until paid.
          </span>
        }
        confirmLabel="Close Ticket"
        confirmClassName="btn-accent"
        onConfirm={handleCloseConfirm}
        onCancel={() => setShowCloseConfirm(false)}
        isPending={updateTicket.isPending}
      />
    </div>
  );
}
