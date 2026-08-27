import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { Customer, Ticket } from '@/store';
import {
  useListCustomers, useListTickets, useGetCustomer,
  useListRecentCustomers, useGetTicket, useListTicketPayments, useUpdateTicket,
  getGetTicketQueryKey, getListTicketsQueryKey,
} from '@workspace/api-client-react';
import { useKeyboard } from '@/contexts/KeyboardContext';
import { TouchInput } from '@/components/TouchInput';
import { CenteredModal } from '@/components/CenteredModal';
import { q } from '@/lib/queryEnabled';

// ── helpers ───────────────────────────────────────────────────────────────────

function fmtDate(s?: string | null) {
  if (!s) return '—';
  const d = new Date(s.length === 10 ? s + 'T00:00:00' : s);
  return d.toLocaleDateString('en-CA');
}
function fmtDateTime(s?: string | null) {
  if (!s) return '—';
  const d = new Date(s);
  return d.toLocaleString('en-CA', { month: '2-digit', day: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const STATUS_PILL: Record<string, string> = {
  open:   'bg-blue-100 text-blue-700',
  ready:  'bg-green-100 text-green-700',
  closed: 'bg-gray-100 text-gray-500',
};

// ── component ─────────────────────────────────────────────────────────────────

export default function Pos() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const searchParams = new URLSearchParams(window.location.search);
  const initialCustomerId = searchParams.get('customerId');

  // ── search state
  const [searchMode, setSearchMode] = useState<'NAME/PHONE' | 'TICKET NO' | 'ACC NO' | 'PICKUP'>('NAME/PHONE');
  const [searchQuery, setSearchQuery] = useState('');
  const keyboard = useKeyboard();
  const [searchResults, setSearchResults] = useState<Customer[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  // ── selection state
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [discountInput, setDiscountInput] = useState('');
  const [discountSaveError, setDiscountSaveError] = useState('');

  // ── modal / feedback state
  const [showLast20, setShowLast20] = useState(false);
  const [showPaymentHistory, setShowPaymentHistory] = useState(false);
  const [showUnavailable, setShowUnavailable] = useState<string | null>(null); // message for unavailable features
  const [showMissingPrereq, setShowMissingPrereq] = useState<string | null>(null); // missing prerequisite msg
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState<number | null>(null);
  const [transferError, setTransferError] = useState('');

  // ── API hooks
  const { refetch: doCustomerSearch } = useListCustomers({ q: searchQuery }, { query: q({ enabled: false }) });
  const { refetch: doTicketSearch }   = useListTickets({ ticketNo: searchQuery }, { query: q({ enabled: false }) });
  const { refetch: doPickupSearch }   = useListTickets({ ticketNo: searchQuery, status: 'ready' }, { query: q({ enabled: false }) });

  const { data: initialCustomer } = useGetCustomer(Number(initialCustomerId), {
    query: q({ enabled: !!initialCustomerId }),
  });
  useEffect(() => {
    if (initialCustomer && !selectedCustomer) setSelectedCustomer(initialCustomer as Customer);
  }, [initialCustomer]);

  const { data: openTickets = [], isLoading: loadingTickets } = useListTickets(
    { customerId: selectedCustomer?.id, status: 'open' },
    { query: q({ enabled: !!selectedCustomer?.id }) },
  );
  const { data: closedTickets = [] } = useListTickets(
    { customerId: selectedCustomer?.id, status: 'closed' },
    { query: q({ enabled: !!selectedCustomer?.id }) },
  );
  const { data: recentCustomers = [] } = useListRecentCustomers({ query: q({ enabled: true }) });

  // Ticket detail
  const { data: ticketDetail, isLoading: loadingDetail } = useGetTicket(selectedTicketId ?? 0, {
    query: q({ enabled: !!selectedTicketId }),
  });
  const { data: ticketPayments = [] } = useListTicketPayments(selectedTicketId ?? 0, {
    query: q({ enabled: !!selectedTicketId }),
  });
  // All ticket payments for payment-history modal (uses same hook but customer-scoped via opened tickets)
  const updateTicket = useUpdateTicket();

  useEffect(() => {
    if (!ticketDetail) return;
    setDiscountInput(Number(ticketDetail.discount ?? 0).toFixed(2));
    setDiscountSaveError('');
  }, [ticketDetail?.id, ticketDetail?.discount]);

  const handleSaveDiscount = () => {
    if (!ticketDetail) return;

    const discount = Number(discountInput);
    if (!Number.isFinite(discount) || discount < 0) return;

    updateTicket.mutate(
      { id: ticketDetail.id, data: { discount } },
      {
        onSuccess: (updatedTicket) => {
          queryClient.setQueryData(getGetTicketQueryKey(updatedTicket.id), updatedTicket);
          queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
          setDiscountInput(updatedTicket.discount.toFixed(2));
          setDiscountSaveError('');
        },
        onError: () => {
          setDiscountSaveError('Unable to save the discount. Please try again.');
        },
      },
    );
  };

  // ── search handler
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    keyboard.close();
    setSearchResults([]);
    setShowResults(false);

    try {
      if (searchMode === 'NAME/PHONE' || searchMode === 'ACC NO') {
        const res = await doCustomerSearch();
        const all = (res.data ?? []) as Customer[];
        if (all.length === 1) { pickCustomer(all[0]); }
        else if (all.length > 1) { setSearchResults(all); setShowResults(true); }
        else { setSearchResults([]); setShowResults(true); }
      } else if (searchMode === 'TICKET NO') {
        const res = await doTicketSearch();
        const tickets = (res.data ?? []) as Ticket[];
        if (tickets[0]?.customer) pickCustomer(tickets[0].customer as Customer);
      } else {
        const res = await doPickupSearch();
        const tickets = (res.data ?? []) as Ticket[];
        if (tickets[0]?.customer) pickCustomer(tickets[0].customer as Customer);
      }
    } finally {
      setIsSearching(false);
    }
  };

  const pickCustomer = (c: Customer) => {
    setSelectedCustomer(c);
    setSelectedTicketId(null);
    setShowResults(false);
    setSearchQuery('');
  };

  // ── Print List handler
  const handlePrintList = () => {
    if (!selectedCustomer) {
      setShowMissingPrereq('Select a customer first to print their open-ticket list.');
      return;
    }
    const tickets = openTickets as Ticket[];
    if (tickets.length === 0) {
      setShowMissingPrereq('This customer has no open tickets to print.');
      return;
    }
    const win = window.open('', '_blank', 'width=700,height=500');
    if (!win) {
      setShowMissingPrereq('Pop-ups are blocked. Please allow pop-ups for this page and try again.');
      return;
    }
    // Escape any HTML special characters to prevent markup injection
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const rows = tickets.map(t => `
      <tr>
        <td>${esc(t.ticketNo)}</td>
        <td>${esc(t.status.toUpperCase())}</td>
        <td>${esc(t.readyDate ?? '—')}</td>
        <td style="text-align:center">${esc(String(t.pieces))}</td>
        <td>${esc(t.rackNo ?? '—')}</td>
        <td style="text-align:right">$${esc(t.total.toFixed(2))}</td>
      </tr>`).join('');
    const heading = `Open Tickets — ${esc(selectedCustomer.firstName)} ${esc(selectedCustomer.lastName)} (${esc(selectedCustomer.acctNo ?? '')})`;
    win.document.write(`<!DOCTYPE html><html><head><title>Open Tickets</title>
      <style>body{font-family:monospace;font-size:12px;padding:12px}
      table{border-collapse:collapse;width:100%}
      th,td{border:1px solid #ccc;padding:4px 8px}th{background:#eee}</style></head>
      <body>
        <h3>${heading}</h3>
        <table><thead><tr><th>Ticket No</th><th>Status</th><th>Ready</th><th>Pcs</th><th>Rack</th><th>Total</th></tr></thead>
        <tbody>${rows}</tbody></table>
      </body></html>`);
    win.document.close();
    win.print();
  };

  // AR balance — closed tickets with remaining balance
  const arTickets = (closedTickets as Ticket[]).filter(t => (t.balance ?? 0) > 0);
  const arTotal   = arTickets.reduce((s, t) => s + (t.balance ?? 0), 0);

  const unpickedTotal = (openTickets as Ticket[]).reduce((s, t) => s + t.total, 0);

  // ── paid amount for detail panel
  const paidAmount = ticketPayments.reduce((s: number, p: any) => s + Number(p.amount ?? 0), 0);

  // ── section label
  const SL = ({ children }: { children: React.ReactNode }) => (
    <div className="text-[10px] font-bold tracking-widest text-bff-muted uppercase mb-1">{children}</div>
  );

  const InfoField = ({ label, value }: { label: string; value?: string | number | null }) => (
    <div>
      <SL>{label}</SL>
      <div className="text-sm font-semibold text-bff-text bg-bff-surface-2 border border-bff-border rounded-lg px-2.5 py-1.5 min-h-[2rem]">
        {value ?? '—'}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-bff-surface-2 overflow-y-auto md:overflow-hidden">

      {/* ── TOP: search + mode tabs + PICKUP/DROP ───────────────────── */}
      <div className="bg-white border-b border-bff-border px-4 py-3 flex flex-col md:flex-row items-stretch md:items-center gap-3 shrink-0">
        {/* Mode tabs */}
        <div className="flex flex-wrap gap-1 shrink-0">
          {(['NAME/PHONE','TICKET NO','ACC NO','PICKUP'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setSearchMode(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-all grow md:grow-0
                ${searchMode === tab ? 'bg-bff-accent text-white' : 'bg-bff-surface-2 text-bff-muted border border-bff-border hover:border-bff-accent'}`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="flex-1 flex flex-wrap sm:flex-nowrap items-center gap-2">
          <span className="text-bff-muted text-sm font-semibold shrink-0 hidden sm:inline">Search ●</span>
          <div className="relative flex-1 min-w-[200px]">
            <TouchInput
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onEnterSubmit={handleSearch}
              label="Customer Search"
              placeholder="Tap field or ⌨️ to type…"
              className="w-full rounded-xl border-2 border-bff-accent bg-yellow-50 px-4 py-2 font-semibold text-bff-text cursor-pointer focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); setShowResults(false); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-bff-muted hover:text-bff-danger"
              >×</button>
            )}
          </div>
          {/* Keyboard toggle */}
          <button
            onClick={() => keyboard.isOpen
              ? keyboard.close()
              : keyboard.open({ value: searchQuery, onChange: setSearchQuery, onSubmit: handleSearch, label: 'Customer Search' })
            }
            title={keyboard.isOpen ? 'Close keyboard' : 'Open keyboard'}
            className={`shrink-0 w-10 h-10 rounded-xl border-2 flex items-center justify-center text-lg transition-all
              ${keyboard.isOpen
                ? 'border-bff-accent bg-bff-accent text-white'
                : 'border-bff-border bg-bff-surface-2 text-bff-muted hover:border-bff-accent hover:text-bff-accent'}`}
          >
            ⌨️
          </button>
          <button
            onClick={handleSearch}
            disabled={isSearching || !searchQuery.trim()}
            className="btn-primary px-5 py-2 shrink-0 disabled:opacity-50 grow sm:grow-0"
          >
            {isSearching ? '…' : 'Search'}
          </button>
        </div>

        {/* PICKUP + DROP */}
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => selectedTicketId && setLocation(`/payment?ticketId=${selectedTicketId}`)}
            disabled={!selectedTicketId}
            className={`flex flex-col items-center gap-0.5 px-5 py-2 rounded-xl font-bold text-sm transition-all flex-1 md:flex-none
              ${selectedTicketId ? 'bg-bff-accent text-white hover:bg-bff-accent/90' : 'bg-bff-surface-2 text-bff-muted border border-bff-border opacity-50 cursor-not-allowed'}`}
          >
            <span className="text-xl">📤</span>
            PICKUP
          </button>
          <button
            onClick={() => selectedCustomer && setLocation(`/new-order?customerId=${selectedCustomer.id}`)}
            disabled={!selectedCustomer}
            className={`flex flex-col items-center gap-0.5 px-5 py-2 rounded-xl font-bold text-sm transition-all flex-1 md:flex-none
              ${selectedCustomer ? 'bg-bff-nav text-white hover:bg-bff-nav/90' : 'bg-bff-surface-2 text-bff-muted border border-bff-border opacity-50 cursor-not-allowed'}`}
          >
            <span className="text-xl">📥</span>
            DROP
          </button>
        </div>
      </div>

      {/* ── MAIN CONTENT ────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:flex-1 md:min-h-0">

        {/* LEFT PANEL */}
        <div className="flex flex-col flex-none md:flex-[3] md:min-h-0 min-w-0 border-b md:border-b-0 md:border-r border-bff-border overflow-visible md:overflow-y-auto">

          {/* Customer Information */}
          <div className="bg-white border-b border-bff-border p-4 shrink-0">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-bold text-bff-muted uppercase tracking-widest">Customer Information</span>
              {selectedCustomer && (
                <span className={`ml-auto text-xs font-bold px-2 py-0.5 rounded-full ${STATUS_PILL.open}`}>
                  {selectedCustomer.type}
                </span>
              )}
            </div>

            {selectedCustomer ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-2">
                {/* Row 1 */}
                <div className="col-span-1"><InfoField label="Acct No" value={selectedCustomer.acctNo} /></div>
                <div className="col-span-1"><InfoField label="M. ID" value={selectedCustomer.id} /></div>
                <div className="col-span-1"><InfoField label="Type" value={selectedCustomer.type} /></div>
                <div className="col-span-1"><InfoField label="Last Visit" value={fmtDate(selectedCustomer.lastVisit)} /></div>
                {/* Row 2 */}
                <div className="col-span-2">
                  <SL>Name</SL>
                  <div className="text-sm font-bold text-bff-text bg-bff-surface-2 border border-bff-border rounded-lg px-2.5 py-1.5">
                    {selectedCustomer.firstName} {selectedCustomer.lastName}
                  </div>
                </div>
                <div className="col-span-1"><InfoField label="Initiated" value={fmtDate(selectedCustomer.initiated)} /></div>
                <div className="col-span-1"><InfoField label="Revenue" value={selectedCustomer.revenue ? `$${Number(selectedCustomer.revenue).toFixed(2)}` : '$0.00'} /></div>
                {/* Row 3 */}
                <div className="col-span-2">
                  <SL>Address</SL>
                  <div className="text-xs font-semibold text-bff-text bg-bff-surface-2 border border-bff-border rounded-lg px-2.5 py-1.5 leading-snug">
                    {[selectedCustomer.address, selectedCustomer.city, selectedCustomer.province].filter(Boolean).join(', ') || '—'}
                    {selectedCustomer.phone && <div className="text-bff-muted">{selectedCustomer.phone}</div>}
                  </div>
                </div>
                <div className="col-span-1"><InfoField label="Ranking" value={selectedCustomer.ranking ?? 'None'} /></div>
                <div className="col-span-1">
                  <SL>Memo</SL>
                  <div className={`text-xs font-semibold rounded-lg px-2.5 py-1.5 min-h-[2rem] border ${selectedCustomer.memo ? 'bg-yellow-50 border-yellow-300 text-yellow-800' : 'bg-bff-surface-2 border-bff-border text-bff-muted'}`}>
                    {selectedCustomer.memo || '—'}
                  </div>
                </div>
                {selectedCustomer.storeCredit !== undefined && Number(selectedCustomer.storeCredit) > 0 && (
                  <div className="col-span-4 mt-1">
                    <span className="inline-block text-xs font-bold text-green-700 bg-green-100 px-3 py-1 rounded-full">
                      Store Credit: ${Number(selectedCustomer.storeCredit).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center py-6 text-bff-muted">
                <div className="text-center">
                  <div className="text-3xl mb-2 opacity-40">👤</div>
                  <div className="text-sm font-medium">Search for a customer to begin</div>
                </div>
              </div>
            )}
          </div>

          {/* Open Tickets table */}
          <div className="flex-1 min-h-0 flex flex-col bg-white">
            <div className="flex items-center justify-between px-4 py-2 border-b border-bff-border bg-bff-surface-2 shrink-0">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-bff-muted uppercase tracking-widest">Open Tickets</span>
                <button
                  onClick={handlePrintList}
                  data-testid="btn-print-list"
                  className="text-xs text-bff-accent font-semibold border border-bff-accent/30 px-2 py-0.5 rounded hover:bg-bff-accent/10"
                >
                  Print List
                </button>
              </div>
              {selectedCustomer && (
                <span className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-0.5 rounded-full">
                  Unpicked Up ${unpickedTotal.toFixed(2)}
                </span>
              )}
            </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-sm min-w-[550px]">
                <thead>
                  <tr className="bg-bff-surface-2 border-b border-bff-border text-xs text-bff-muted font-bold uppercase tracking-wide">
                    <th className="px-3 py-2 text-left">Ticket No</th>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-left">Ready</th>
                    <th className="px-3 py-2 text-center">Pcs</th>
                    <th className="px-3 py-2 text-left">Rack No</th>
                    <th className="px-3 py-2 text-right">Total</th>
                    <th className="px-3 py-2 text-center w-24"></th>
                  </tr>
                </thead>
                <tbody>
                  {loadingTickets ? (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-bff-muted italic">Loading…</td></tr>
                  ) : (openTickets as Ticket[]).length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-bff-muted italic">
                      {selectedCustomer ? 'No open tickets' : 'Select a customer to view tickets'}
                    </td></tr>
                  ) : (
                    (openTickets as Ticket[]).map(t => (
                      <tr
                        key={t.id}
                        onClick={() => setSelectedTicketId(selectedTicketId === t.id ? null : t.id)}
                        className={`border-b border-bff-border cursor-pointer transition-colors
                          ${selectedTicketId === t.id
                            ? 'bg-yellow-100 hover:bg-yellow-200'
                            : 'hover:bg-bff-surface-2'}`}
                      >
                        <td className="px-3 py-2 font-mono font-bold text-bff-text">{t.ticketNo}</td>
                        <td className="px-3 py-2">
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${STATUS_PILL[t.status] ?? 'bg-gray-100 text-gray-600'}`}>
                            {t.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-bff-muted">{t.readyDate ?? '—'}</td>
                        <td className="px-3 py-2 text-center font-semibold">{t.pieces}</td>
                        <td className="px-3 py-2 text-bff-muted">{t.rackNo ?? '—'}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold">${t.total.toFixed(2)}</td>
                        <td className="px-3 py-2 text-center">
                          <button
                            onClick={e => { e.stopPropagation(); setSelectedTicketId(selectedTicketId === t.id ? null : t.id); }}
                            className={`text-xs font-bold px-2.5 py-1 rounded-lg transition-colors
                              ${selectedTicketId === t.id
                                ? 'bg-bff-accent text-white'
                                : 'text-bff-accent border border-bff-accent/40 hover:bg-bff-accent hover:text-white'}`}
                          >
                            {selectedTicketId === t.id ? '← Hide' : 'View Details'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Account Receivable */}
          <div className="bg-white border-t border-bff-border shrink-0">
            <div className="flex items-center justify-between px-4 py-2 bg-bff-surface-2 border-b border-bff-border">
              <span className="text-xs font-bold text-bff-muted uppercase tracking-widest">Account Receivable</span>
              <span className={`text-xs font-bold px-3 py-0.5 rounded-full ${arTotal > 0 ? 'text-red-700 bg-red-50' : 'text-gray-500 bg-gray-100'}`}>
                ${arTotal.toFixed(2)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[300px]">
                <thead>
                  <tr className="text-bff-muted font-bold uppercase tracking-wide border-b border-bff-border">
                  <th className="px-3 py-1.5 text-left">Ticket No</th>
                  <th className="px-3 py-1.5 text-left">Drop Off</th>
                  <th className="px-3 py-1.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {arTickets.length === 0 ? (
                  <tr><td colSpan={3} className="px-4 py-2 text-center text-bff-muted italic">$0.00</td></tr>
                ) : arTickets.map(t => (
                  <tr key={t.id} className="border-b border-bff-border hover:bg-bff-surface-2">
                    <td className="px-3 py-1.5 font-mono font-bold">{t.ticketNo}</td>
                    <td className="px-3 py-1.5 text-bff-muted">{fmtDate(t.createdAt)}</td>
                    <td className="px-3 py-1.5 text-right font-mono font-bold text-red-600">${(t.balance ?? 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL */}
        <div className="flex-none md:flex-[2] flex flex-col min-w-0 bg-bff-surface-2">

          {selectedTicketId && loadingDetail ? (
            /* ── LOADING DETAIL ── */
            <div className="flex flex-col items-center justify-center min-h-56 md:h-full gap-3 text-bff-muted">
              <div className="w-8 h-8 border-4 border-bff-accent border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-medium">Loading ticket…</span>
            </div>
          ) : selectedTicketId && ticketDetail ? (
            /* ── TICKET DETAIL ── */
            <div className="flex flex-col md:h-full overflow-visible md:overflow-hidden">
              {/* Detail header */}
              <div className="bg-white border-b border-bff-border px-4 py-3 shrink-0">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1.5 text-xs">
                  <div>
                    <span className="text-bff-muted font-semibold">Ticket No&nbsp;&nbsp;</span>
                    <span className="font-mono font-bold text-bff-text">{ticketDetail.ticketNo}</span>
                  </div>
                  <div>
                    <span className="text-bff-muted font-semibold">Total Pieces&nbsp;&nbsp;</span>
                    <span className="font-bold">{ticketDetail.pieces} PCS</span>
                  </div>
                  <div>
                    <span className="text-bff-muted font-semibold">Drop Off&nbsp;&nbsp;</span>
                    <span className="font-semibold">{fmtDateTime(ticketDetail.createdAt)}</span>
                  </div>
                  <div>
                    <span className="text-bff-muted font-semibold">Ready Date&nbsp;&nbsp;</span>
                    <span className="font-semibold">{ticketDetail.readyDate ?? '—'}</span>
                  </div>
                  <div>
                    <span className="text-bff-muted font-semibold">Take Out&nbsp;&nbsp;</span>
                    <span className={`font-bold ${ticketDetail.status === 'ready' ? 'text-green-600' : 'text-bff-muted'}`}>
                      {ticketDetail.status === 'ready' ? '✓ Ready' : ticketDetail.status.toUpperCase()}
                    </span>
                  </div>
                  {ticketDetail.rackNo && (
                    <div>
                      <span className="text-bff-muted font-semibold">Rack No&nbsp;&nbsp;</span>
                      <span className="font-bold">{ticketDetail.rackNo}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Items table */}
              <div className="md:flex-1 overflow-x-auto bg-white">
                <table className="w-full text-sm min-w-[350px]">
                  <thead>
                    <tr className="bg-bff-surface-2 border-b border-bff-border text-xs text-bff-muted font-bold uppercase tracking-wide">
                      <th className="px-3 py-2 text-center w-10">Cat.</th>
                      <th className="px-3 py-2 text-center w-8">Qty</th>
                      <th className="px-3 py-2 text-left">Item</th>
                      <th className="px-3 py-2 text-right w-20">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(ticketDetail.items ?? []).length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-6 text-center text-bff-muted italic">No items</td></tr>
                    ) : (ticketDetail.items ?? []).map((item: any, i: number) => (
                      <tr key={i} className={`border-b border-bff-border ${i % 2 === 0 ? 'bg-white' : 'bg-bff-surface-2/50'}`}>
                        <td className="px-3 py-2 text-center">
                          <span className={`inline-block w-7 h-7 rounded-lg text-white text-xs font-black flex items-center justify-center
                            ${item.serviceCode === 'R' ? 'bg-orange-500'
                            : item.serviceCode === 'A' ? 'bg-blue-500'
                            : item.serviceCode === 'S' ? 'bg-green-600'
                            : 'bg-yellow-600'}`}>
                            {item.serviceCode}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center font-semibold">1</td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-bff-text text-xs leading-snug">
                            {item.description}
                          </div>
                          <div className="text-bff-muted text-[10px]">
                            {[item.color, item.material, item.brand].filter(Boolean).join(', ')}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold">${Number(item.price).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Financial summary */}
              <div className="bg-white border-t border-bff-border px-4 py-3 shrink-0">
                <div className="flex gap-4 items-start">
                  <div className="flex-1 text-xs space-y-1">
                    <div className="flex justify-between text-bff-muted">
                      <span>Subtotal:</span>
                      <span className="font-mono">${Number(ticketDetail.subtotal ?? 0).toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-bff-muted">
                      <label htmlFor="ticket-discount">Discount:</label>
                      <div className="flex items-center gap-1">
                        <span className="font-mono">$</span>
                        <input
                          id="ticket-discount"
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={discountInput}
                          onChange={event => setDiscountInput(event.target.value)}
                          className="w-20 rounded-md border border-bff-border px-1.5 py-1 text-right font-mono text-bff-text focus:outline-none focus:ring-2 focus:ring-bff-accent"
                          aria-label="Ticket discount"
                        />
                        <button
                          onClick={handleSaveDiscount}
                          disabled={
                            updateTicket.isPending ||
                            !discountInput.trim() ||
                            !Number.isFinite(Number(discountInput)) ||
                            Number(discountInput) < 0
                          }
                          className="rounded-md bg-bff-nav px-2 py-1 text-[10px] font-bold text-white hover:bg-bff-nav/90 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {updateTicket.isPending ? 'Saving…' : 'Save'}
                        </button>
                      </div>
                    </div>
                    {discountSaveError && (
                      <p className="text-right text-[10px] font-medium text-bff-danger">{discountSaveError}</p>
                    )}
                    <div className="flex justify-between text-bff-muted">
                      <span>UpCharge:</span><span className="font-mono">$0.00</span>
                    </div>
                    <div className="flex justify-between text-bff-muted">
                      <span>Env Charge:</span><span className="font-mono">$0.00</span>
                    </div>
                    <div className="flex justify-between text-bff-muted">
                      <span>Tax:</span>
                      <span className="font-mono">${Number(ticketDetail.tax ?? 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between border-t border-bff-border pt-1 mt-1 text-sm font-bold text-bff-text">
                      <span>Total:</span>
                      <span className="font-mono">${Number(ticketDetail.total ?? 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-bff-muted">
                      <span>Payment:</span>
                      <span className="font-mono">${paidAmount.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-bff-text">
                      <span>Balance Due:</span>
                      <span className="font-mono">${Number(ticketDetail.balance ?? 0).toFixed(2)}</span>
                    </div>
                  </div>
                  {/* Operation / Transfer */}
                  <div className="flex flex-col gap-2 shrink-0">
                    <button
                      data-testid="btn-operation"
                      onClick={() => setLocation('/operations')}
                      className="px-4 py-2 rounded-xl bg-bff-surface-2 border border-bff-border text-xs font-bold text-bff-text hover:bg-bff-accent/10"
                    >
                      Operation
                    </button>
                    <button
                      data-testid="btn-ticket-transfer"
                      onClick={() => {
                        setTransferTargetId(null);
                        setTransferError('');
                        setTransferOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-bff-surface-2 border border-bff-border text-xs font-bold text-bff-text hover:bg-bff-accent/10"
                    >
                      🔀 Ticket Transfer
                    </button>
                  </div>
                </div>
              </div>

              {/* Detail actions */}
              <div className="px-4 py-3 border-t border-bff-border bg-white flex gap-2 shrink-0">
                <button
                  onClick={() => setSelectedTicketId(null)}
                  className="btn-secondary flex-1 py-2 text-sm border border-bff-border"
                >
                  Close
                </button>
                <button
                  onClick={() => setLocation(`/payment?ticketId=${selectedTicketId}`)}
                  className="btn-accent flex-[2] py-2 text-sm font-bold"
                >
                  💳 Pickup / Pay
                </button>
              </div>
            </div>

          ) : (
            /* ── PAYMENT SIDEBAR (no ticket selected) ── */
            <div className="flex flex-col md:h-full p-4 gap-3">
              {/* Credit/Debit — navigates to payment screen (requires a ticket) */}
              <button
                data-testid="btn-credit-debit"
                onClick={() => {
                  if (!selectedTicketId) {
                    setShowMissingPrereq('Select a ticket first to process a payment.');
                  } else {
                    setLocation(`/payment?ticketId=${selectedTicketId}`);
                  }
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl bg-white border-2 border-bff-border hover:border-bff-accent hover:bg-bff-accent/5 transition-all shadow-sm"
              >
                <span className="text-3xl">💳</span>
                <span className="text-xs font-bold text-bff-text uppercase tracking-wide">Credit / Debit</span>
              </button>

              {/* A/R Payment — requires a customer with A/R balance */}
              <button
                data-testid="btn-ar-payment"
                onClick={() => {
                  if (!selectedCustomer) {
                    setShowMissingPrereq('Select a customer first to apply an A/R payment.');
                  } else if (arTotal <= 0) {
                    setShowMissingPrereq('This customer has no outstanding A/R balance.');
                  } else {
                    // Navigate to payment with first AR ticket
                    const firstArTicket = arTickets[0];
                    setLocation(`/payment?ticketId=${firstArTicket.id}`);
                  }
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl bg-white border-2 border-bff-border hover:border-bff-accent hover:bg-bff-accent/5 transition-all shadow-sm"
              >
                <span className="text-3xl">📒</span>
                <span className="text-xs font-bold text-bff-text uppercase tracking-wide">A/R Payment</span>
                {selectedCustomer && arTotal > 0 && (
                  <span className="text-[10px] font-semibold text-red-600">Balance: ${arTotal.toFixed(2)}</span>
                )}
              </button>

              {/* Payment Only — same as Credit/Debit path */}
              <button
                data-testid="btn-payment-only"
                onClick={() => {
                  if (!selectedTicketId) {
                    setShowMissingPrereq('Select a ticket first to process a payment.');
                  } else {
                    setLocation(`/payment?ticketId=${selectedTicketId}`);
                  }
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl bg-white border-2 border-bff-border hover:border-bff-accent hover:bg-bff-accent/5 transition-all shadow-sm"
              >
                <span className="text-3xl">💵</span>
                <span className="text-xs font-bold text-bff-text uppercase tracking-wide">Payment Only</span>
              </button>

              {/* Change Payment — void last tender and re-enter */}
              <button
                data-testid="btn-change-payment"
                onClick={() => {
                  if (!selectedTicketId) {
                    setShowMissingPrereq('Select a ticket first to change a payment.');
                  } else if (ticketPayments.length === 0) {
                    setShowMissingPrereq('This ticket has no payments to change. Use Payment to add a tender.');
                  } else {
                    setLocation(`/payment?ticketId=${selectedTicketId}&change=1`);
                  }
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl bg-white border-2 border-bff-border hover:border-bff-accent hover:bg-bff-accent/5 transition-all shadow-sm"
              >
                <span className="text-3xl">🔄</span>
                <span className="text-xs font-bold text-bff-text uppercase tracking-wide">Change Payment</span>
              </button>

              {!selectedCustomer && (
                <div className="flex-1 flex items-center justify-center text-center text-bff-muted text-sm">
                  <div>
                    <div className="text-4xl mb-2 opacity-30">🔍</div>
                    Search for a customer<br />then click a ticket to view details
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── BOTTOM ACTION BAR ────────────────────────────────────────── */}
      <div className="bg-white border-t border-bff-border px-3 py-2 flex items-center gap-1.5 shrink-0 overflow-x-auto">
        {/* New Customer */}
        <button
          data-testid="btn-new-customer"
          onClick={() => setLocation('/new-customer')}
          className="min-w-[72px] md:min-w-0 md:flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl hover:bg-bff-surface-2 transition-colors"
        >
          <span className="text-xl">👤</span>
          <span className="text-[9px] font-semibold text-bff-muted text-center leading-tight">New Customer</span>
        </button>

        {/* Edit Customer — requires selection */}
        <button
          data-testid="btn-edit-customer"
          onClick={() => {
            if (!selectedCustomer) {
              setShowMissingPrereq('Select a customer first to edit their information.');
            } else {
              const returnTo = encodeURIComponent(`/pos?customerId=${selectedCustomer.id}`);
              setLocation(`/customer-detail?customerId=${selectedCustomer.id}&from=${returnTo}`);
            }
          }}
          className="min-w-[72px] md:min-w-0 md:flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl hover:bg-bff-surface-2 transition-colors"
        >
          <span className="text-xl">✏️</span>
          <span className="text-[9px] font-semibold text-bff-muted text-center leading-tight">Edit Customer</span>
        </button>

        {/* Edit Ticket — requires a ticket selected */}
        <button
          data-testid="btn-edit-ticket"
          onClick={() => {
            if (!selectedTicketId) {
              setShowMissingPrereq('Select a ticket from the Open Tickets list to edit it.');
            } else {
              setLocation(`/edit-ticket?ticketId=${selectedTicketId}&from=/pos${selectedCustomer ? `?customerId=${selectedCustomer.id}` : ''}`);
            }
          }}
          className="min-w-[72px] md:min-w-0 md:flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl hover:bg-bff-surface-2 transition-colors"
        >
          <span className="text-xl">🎫</span>
          <span className="text-[9px] font-semibold text-bff-muted text-center leading-tight">Edit Ticket</span>
        </button>

        {/* Last 20 Customers */}
        <button
          data-testid="btn-last-20-customers"
          onClick={() => setShowLast20(true)}
          className="min-w-[72px] md:min-w-0 md:flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl hover:bg-bff-surface-2 transition-colors"
        >
          <span className="text-xl">🕐</span>
          <span className="text-[9px] font-semibold text-bff-muted text-center leading-tight">Last 20 Customers</span>
        </button>

        {/* Payment History — requires a ticket */}
        <button
          data-testid="btn-payment-history"
          onClick={() => {
            if (!selectedTicketId) {
              setShowMissingPrereq('Select a ticket to view its payment history.');
            } else {
              setShowPaymentHistory(true);
            }
          }}
          className="min-w-[72px] md:min-w-0 md:flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl hover:bg-bff-surface-2 transition-colors"
        >
          <span className="text-xl">💰</span>
          <span className="text-[9px] font-semibold text-bff-muted text-center leading-tight">Payment History</span>
        </button>

        {/* Ticket History */}
        <button
          data-testid="btn-ticket-history"
          onClick={() => setLocation('/ticket-search')}
          className="min-w-[72px] md:min-w-0 md:flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl hover:bg-bff-surface-2 transition-colors"
        >
          <span className="text-xl">📋</span>
          <span className="text-[9px] font-semibold text-bff-muted text-center leading-tight">Ticket History</span>
        </button>

        {/* Pickup Order — requires a ticket */}
        <button
          data-testid="btn-pickup-order"
          onClick={() => {
            if (!selectedTicketId) {
              setShowMissingPrereq('Select a ticket to go to the Pickup screen.');
            } else {
              setLocation(`/pickup?ticketId=${selectedTicketId}${selectedCustomer ? `&customerId=${selectedCustomer.id}` : ''}`);
            }
          }}
          className="min-w-[72px] md:min-w-0 md:flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl hover:bg-bff-surface-2 transition-colors"
        >
          <span className="text-xl">📦</span>
          <span className="text-[9px] font-semibold text-bff-muted text-center leading-tight">Pickup Order</span>
        </button>

        {/* Quick Drop — requires a customer */}
        <button
          data-testid="btn-quick-drop"
          onClick={() => {
            if (!selectedCustomer) {
              setShowMissingPrereq('Select a customer first before creating a new drop.');
            } else {
              setLocation(`/new-order?customerId=${selectedCustomer.id}`);
            }
          }}
          className="min-w-[72px] md:min-w-0 md:flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl hover:bg-bff-surface-2 transition-colors"
        >
          <span className="text-xl">⚡</span>
          <span className="text-[9px] font-semibold text-bff-muted text-center leading-tight">Quick Drop</span>
        </button>
      </div>

      {/* ── CUSTOMER SEARCH RESULTS ──────────────────────────────────── */}
      {showResults && (
        <div className="fixed inset-0 z-[150] flex items-start justify-center pt-20 px-4 bg-bff-nav/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex overflow-hidden border border-bff-border">
            {/* Results list */}
            <div className="flex-1 flex flex-col min-w-0">
              <div className="px-4 py-3 bg-bff-surface-2 border-b border-bff-border">
                <span className="text-xs font-bold text-bff-muted uppercase tracking-widest">
                  Customer Search Result — {searchResults.length} found
                </span>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-bff-border max-h-80">
                {searchResults.length === 0 ? (
                  <div className="px-4 py-8 text-center text-bff-muted italic">No customers found</div>
                ) : searchResults.map(c => (
                  <button
                    key={c.id}
                    onClick={() => pickCustomer(c)}
                    className="w-full text-left px-4 py-3 hover:bg-bff-accent/10 transition-colors flex items-start gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-0.5">
                        <span className="text-xs font-bold text-bff-muted font-mono">{c.acctNo}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-semibold">{c.type}</span>
                        {c.ranking && <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-semibold">{c.ranking}</span>}
                      </div>
                      <div className="font-bold text-bff-text">{c.firstName} {c.lastName}</div>
                      {c.address && <div className="text-xs text-bff-muted">{c.address}, {c.city}</div>}
                    </div>
                    <div className="text-sm font-semibold text-bff-muted shrink-0">{c.phone}</div>
                  </button>
                ))}
              </div>
            </div>
            {/* Action column */}
            <div className="w-36 bg-bff-surface-2 border-l border-bff-border flex flex-col p-3 gap-2">
              <div className="text-xs font-bold text-bff-muted uppercase tracking-widest text-center mb-1">Customer Search</div>
              <button
                onClick={() => setShowResults(false)}
                className="w-full py-2 rounded-xl bg-red-500 text-white text-xs font-bold hover:bg-red-600"
              >
                ✕ Cancel
              </button>
              <button
                onClick={() => { setShowResults(false); setLocation('/new-customer'); }}
                className="w-full py-2 rounded-xl bg-green-600 text-white text-xs font-bold hover:bg-green-700"
              >
                + Add New
              </button>
              <button
                data-testid="btn-extended-search"
                onClick={() => { setShowResults(false); setLocation('/ticket-search'); }}
                className="w-full py-2 rounded-xl bg-bff-surface-2 border border-bff-border text-bff-text text-xs font-bold hover:bg-bff-accent/10"
                title="Search by ticket number, rack, tag, or label"
              >
                Ticket Search
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── LAST 20 CUSTOMERS MODAL ──────────────────────────────────── */}
      <CenteredModal
        isOpen={showLast20}
        onClose={() => setShowLast20(false)}
        title="Recent Customers"
        width="max-w-lg"
      >
        <div className="divide-y divide-bff-border">
          {(recentCustomers as Customer[]).length === 0 ? (
            <div className="px-6 py-10 text-center text-bff-muted italic">No recent customers on record.</div>
          ) : (recentCustomers as Customer[]).slice(0, 20).map(c => (
            <button
              key={c.id}
              data-testid={`recent-customer-${c.id}`}
              onClick={() => { pickCustomer(c); setShowLast20(false); }}
              className="w-full text-left px-5 py-3 hover:bg-bff-accent/10 transition-colors flex items-center justify-between gap-3"
            >
              <div>
                <div className="font-bold text-bff-text text-sm">{c.firstName} {c.lastName}</div>
                <div className="text-xs text-bff-muted font-mono">{c.acctNo} · {c.phone}</div>
              </div>
              <span className="text-xs font-semibold text-bff-accent shrink-0">Select →</span>
            </button>
          ))}
        </div>
      </CenteredModal>

      {/* ── PAYMENT HISTORY MODAL ────────────────────────────────────── */}
      <CenteredModal
        isOpen={showPaymentHistory}
        onClose={() => setShowPaymentHistory(false)}
        title={`Payment History — Ticket ${ticketDetail?.ticketNo ?? ''}`}
        width="max-w-lg"
      >
        <div className="p-4">
          {ticketPayments.length === 0 ? (
            <div className="py-8 text-center text-bff-muted italic">No payments recorded for this ticket.</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-bff-surface-2 text-xs text-bff-muted font-bold uppercase tracking-wide border-b border-bff-border">
                  <th className="px-3 py-2 text-left">Date</th>
                  <th className="px-3 py-2 text-left">Type</th>
                  <th className="px-3 py-2 text-left">Reference</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {ticketPayments.map((p: any) => (
                  <tr key={p.id} className="border-b border-bff-border hover:bg-bff-surface-2">
                    <td className="px-3 py-2 text-bff-muted">{fmtDateTime(p.createdAt)}</td>
                    <td className="px-3 py-2 font-semibold">{p.type}</td>
                    <td className="px-3 py-2 text-bff-muted font-mono text-xs">{p.reference ?? '—'}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-green-700">${Number(p.amount).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-bff-border bg-bff-surface-2">
                  <td colSpan={3} className="px-3 py-2 text-sm font-bold text-right text-bff-text">Total Paid:</td>
                  <td className="px-3 py-2 text-right font-mono font-black text-green-700">${paidAmount.toFixed(2)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </CenteredModal>

      <CenteredModal
        isOpen={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Transfer Ticket"
        width="max-w-lg"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Transfer ticket"
          className="p-4 flex flex-col gap-3"
        >
          <p className="text-sm text-bff-muted">
            Move ticket {ticketDetail?.ticketNo ?? ''} from{' '}
            {selectedCustomer ? `${selectedCustomer.firstName} ${selectedCustomer.lastName}` : 'the current customer'}{' '}
            to another account.
          </p>
          <div className="divide-y divide-bff-border rounded-xl border border-bff-border max-h-64 overflow-y-auto">
            {(recentCustomers as Customer[]).filter(c => c.id !== selectedCustomer?.id).length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-bff-muted italic">
                No other recent customers are available. Search and open another customer first, then return here.
              </div>
            ) : (recentCustomers as Customer[])
              .filter(c => c.id !== selectedCustomer?.id)
              .map(c => (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`transfer-customer-${c.id}`}
                  onClick={() => setTransferTargetId(c.id)}
                  className={`w-full text-left px-4 py-3 ${transferTargetId === c.id ? 'bg-bff-accent/10' : 'hover:bg-bff-surface-2'}`}
                >
                  <div className="font-bold text-sm text-bff-text">{c.firstName} {c.lastName}</div>
                  <div className="text-xs font-mono text-bff-muted">{c.acctNo} · {c.phone}</div>
                </button>
              ))}
          </div>
          {transferError && <p className="text-sm text-red-600">{transferError}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn-secondary flex-1 py-2" onClick={() => setTransferOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              data-testid="btn-confirm-transfer"
              className="btn-primary flex-1 py-2"
              disabled={!transferTargetId || updateTicket.isPending}
              onClick={() => {
                const dest = (recentCustomers as Customer[]).find(c => c.id === transferTargetId);
                if (!dest || !ticketDetail) return;
                const fromName = selectedCustomer
                  ? `${selectedCustomer.firstName} ${selectedCustomer.lastName}`
                  : 'previous customer';
                const notes = [
                  ticketDetail.notes,
                  `Transferred from ${fromName} to ${dest.firstName} ${dest.lastName} (#${dest.id}).`,
                ].filter(Boolean).join('\n');
                setTransferError('');
                updateTicket.mutate(
                  { id: ticketDetail.id, data: { notes, customerId: dest.id } as Parameters<typeof updateTicket.mutate>[0]['data'] },
                  {
                    onSuccess: () => {
                      queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
                      pickCustomer(dest);
                      setTransferOpen(false);
                    },
                    onError: () => setTransferError('Unable to transfer this ticket. Please try again.'),
                  },
                );
              }}
            >
              Confirm Transfer
            </button>
          </div>
        </div>
      </CenteredModal>

      {/* ── MISSING PREREQUISITE MODAL ───────────────────────────────── */}
      {showMissingPrereq && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Action requires selection"
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 flex flex-col items-center gap-4">
            <div className="text-4xl">ℹ️</div>
            <p className="text-sm font-medium text-bff-text text-center">{showMissingPrereq}</p>
            <button
              autoFocus
              data-testid="btn-missing-prereq-close"
              onClick={() => setShowMissingPrereq(null)}
              className="btn-primary w-full py-2.5"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* ── FEATURE UNAVAILABLE MODAL ────────────────────────────────── */}
      {showUnavailable && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Feature not available"
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 flex flex-col items-center gap-4">
            <div className="text-4xl">🚧</div>
            <h3 className="text-base font-bold text-bff-text">Not Available</h3>
            <p className="text-sm font-medium text-bff-muted text-center">{showUnavailable}</p>
            <button
              autoFocus
              data-testid="btn-unavailable-close"
              onClick={() => setShowUnavailable(null)}
              className="btn-primary w-full py-2.5"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
