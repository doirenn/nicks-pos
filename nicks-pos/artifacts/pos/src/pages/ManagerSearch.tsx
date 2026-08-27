import React, { useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useListCustomers, useListTickets, useListUsers } from '@workspace/api-client-react';
import type { Customer, Ticket, User } from '@workspace/api-client-react';
import { openPrintWindow } from '@/lib/print';
import {
  businessMonth,
  businessMonthLabel,
  torontoMonthBoundaries,
  type BusinessMonth,
} from '@/lib/businessTime';

/* ── data ─────────────────────────────────────────────────────────────────── */
const CUSTOMER_TYPES = [
  { id: '101', label: 'All' },
  { id: '102', label: 'Regular' },
  { id: '103', label: 'Instant Charge with Credit Card' },
  { id: '104', label: 'Monthly Charge with Credit Card' },
  { id: '105', label: 'Monthly Charge by Check' },
  { id: '106', label: 'Group Account' },
  { id: '107', label: 'Hotel Guest' },
  { id: '108', label: 'Benefit' },
  { id: '109', label: 'Wholesale' },
  { id: '110', label: 'Disabled Customer' },
];

type SideTab = '1' | '2' | '3' | '4' | '5' | '6' | '7';
type TopTab  = 'type' | 'name' | 'address' | 'phone' | 'card';

const SIDE_TABS: { id: SideTab; label: string }[] = [
  { id: '1', label: 'Customer' },
  { id: '2', label: 'Edited Tickets' },
  { id: '3', label: 'Pickup-Delivery' },
  { id: '4', label: 'Shoe' },
  { id: '5', label: 'Clerk Evaluation' },
  { id: '6', label: 'Report' },
  { id: '7', label: 'Credit Card History' },
];

const TOP_TABS: { id: TopTab; label: string; icon: string }[] = [
  { id: 'type',    label: 'Type',         icon: '👥' },
  { id: 'name',    label: 'Name',         icon: '🔤' },
  { id: 'address', label: 'Address',      icon: '📍' },
  { id: 'phone',   label: 'Phone No',     icon: '📞' },
  { id: 'card',    label: 'Card & Check', icon: '💳' },
];

const SERVICE_NAMES: Record<string, string> = {
  R: 'Repair', A: 'Alteration', S: 'Professional Shine', D: 'Cleaning', C: 'Cleaning',
};
function TypeRow({
  id, label, active, onClick,
}: { id: string; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-0 w-full rounded overflow-hidden border text-left transition-all
        ${active
          ? 'border-orange-500 bg-slate-700 text-white'
          : 'border-slate-600 bg-slate-700/60 text-slate-200 hover:border-slate-400'}`}
    >
      <span className={`shrink-0 px-3 py-2.5 text-xs font-black font-mono min-w-[3rem] text-center
        ${active ? 'bg-orange-500 text-white' : 'bg-slate-600 text-slate-400'}`}>
        {id}
      </span>
      <span className="px-4 py-2.5 text-sm font-semibold flex-1">{label}</span>
    </button>
  );
}

/* ── field row helper ─────────────────────────────────────────────────────── */
function Field({ label, placeholder, type = 'text' }: { label: string; placeholder?: string; type?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm font-bold text-slate-300 w-28 text-right shrink-0">{label}</span>
      <input
        type={type}
        placeholder={placeholder ?? label}
        className="flex-1 rounded border border-slate-500 bg-slate-700 text-white px-3 py-2 text-sm outline-none focus:border-orange-400 placeholder-slate-500"
      />
    </div>
  );
}

/* ── results table ────────────────────────────────────────────────────────── */
const PAGE_SIZE = 14;

type EditedDateRange = 'today' | 'week' | 'month';

function startOfEditedDateRange(range: EditedDateRange): Date {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (range === 'week') start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  if (range === 'month') start.setDate(1);
  return start;
}

function displayCustomerName(ticket: Ticket): string {
  if (!ticket.customer) return 'Walk-in customer';
  return [ticket.customer.firstName, ticket.customer.lastName].filter(Boolean).join(' ') || 'Walk-in customer';
}

function EditedTicketsView({
  tickets,
  dateRange,
  onDateRangeChange,
}: {
  tickets: Ticket[];
  dateRange: EditedDateRange;
  onDateRangeChange: (range: EditedDateRange) => void;
}) {
  const [, setLocation] = useLocation();
  const [selectedEdit, setSelectedEdit] = useState<{ editId: number; ticketId: number } | null>(null);
  const [page, setPage] = useState(0);
  const rangeStart = startOfEditedDateRange(dateRange).getTime();
  const rows = tickets
    .flatMap(ticket => (ticket.editHistory ?? [])
      .filter(edit => new Date(edit.editedAt).getTime() >= rangeStart)
      .map(edit => ({ ticket, edit })))
    .sort((a, b) => new Date(b.edit.editedAt).getTime() - new Date(a.edit.editedAt).getTime());
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const selectRange = (range: EditedDateRange) => {
    onDateRangeChange(range);
    setSelectedEdit(null);
    setPage(0);
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <span className="text-xs font-black uppercase tracking-wider text-slate-300">Edited</span>
        {([['today', 'Today'], ['week', 'This Week'], ['month', 'This Month']] as const).map(([id, label]) => (
          <button key={id} onClick={() => selectRange(id)} className={`rounded-lg border px-3 py-2 text-xs font-black transition-colors ${
            dateRange === id ? 'border-orange-500 bg-orange-500 text-white' : 'border-slate-600 bg-slate-800 text-slate-300 hover:border-slate-400'
          }`}>{label}</button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-hidden rounded-xl border-4 border-purple-600 bg-white">
        <div className="border-b border-purple-200 px-3 py-1 text-xs font-black text-purple-700">{rows.length} Edit{rows.length === 1 ? '' : 's'}</div>
        <div className="h-full overflow-auto">
          <table className="w-full text-xs border-collapse min-w-[38rem]">
            <thead className="sticky top-0 z-10 bg-slate-300 text-slate-800">
              <tr>{['Ticket No', 'Customer Name', 'Edited By', 'Original Status', 'New Status', 'Edit Date/Time'].map(label => (
                <th key={label} className="border border-slate-400 px-3 py-2 text-left font-black">{label}</th>
              ))}</tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-16 text-center text-slate-400">No edited tickets in this period</td></tr>
              ) : pageRows.map(({ ticket, edit }, index) => (
                <tr key={edit.id} onClick={() => setSelectedEdit({ editId: edit.id, ticketId: ticket.id })} className={`cursor-pointer border-b border-slate-200 transition-colors ${
                  selectedEdit?.editId === edit.id ? 'bg-yellow-300 text-slate-900 font-semibold' : index % 2 === 0 ? 'bg-white text-slate-800 hover:bg-yellow-50' : 'bg-slate-50 text-slate-800 hover:bg-yellow-50'
                }`}>
                  <td className="border-r border-slate-200 px-3 py-2 font-mono">{ticket.ticketNo}</td>
                  <td className="border-r border-slate-200 px-3 py-2">{displayCustomerName(ticket)}</td>
                  <td className="border-r border-slate-200 px-3 py-2">{edit.editedBy}</td>
                  <td className="border-r border-slate-200 px-3 py-2 capitalize">{edit.originalStatus}</td>
                  <td className="border-r border-slate-200 px-3 py-2 capitalize">{edit.newStatus}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(edit.editedAt).toLocaleString('en-CA')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button onClick={() => selectedEdit && setLocation(`/edit-ticket?ticketId=${selectedEdit.ticketId}&from=/manager-search`)} disabled={!selectedEdit}
          className="rounded-xl border-2 border-slate-500 bg-slate-700 px-5 py-3 text-xs font-bold text-slate-200 transition-colors hover:border-orange-500 disabled:cursor-not-allowed disabled:opacity-40">View</button>
        <div className="flex gap-1">
          <button onClick={() => setPage(0)} className="rounded border border-slate-600 px-3 py-2 text-xs text-slate-300">First</button>
          <button onClick={() => setPage(value => Math.max(0, value - 1))} className="rounded border border-slate-600 px-3 py-2 text-xs text-slate-300">Prev</button>
          <button onClick={() => setPage(value => Math.min(totalPages - 1, value + 1))} className="rounded border border-slate-600 px-3 py-2 text-xs text-slate-300">Next</button>
          <button onClick={() => setPage(totalPages - 1)} className="rounded border border-slate-600 px-3 py-2 text-xs text-slate-300">Last</button>
        </div>
        <span className="text-xs font-mono text-slate-400">{safePage + 1} / {totalPages}</span>
      </div>
    </div>
  );
}

function ResultsView({
  customers, onClose,
}: { customers: Customer[]; onClose: () => void }) {
  const [, setLocation] = useLocation();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [page,       setPage]       = useState(0);

  const totalPages = Math.max(1, Math.ceil(customers.length / PAGE_SIZE));
  const pageRows   = customers.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2">

      {/* Purple-bordered results area — white interior matching reference */}
      <div className="flex-1 rounded-xl border-4 border-purple-600 overflow-hidden flex flex-col min-h-0 bg-white">

        {/* Count label */}
        <div className="px-3 py-1 bg-white shrink-0 border-b border-purple-200">
          <span className="text-xs font-black text-purple-700">{customers.length} Count</span>
        </div>

        {/* Table — light theme matching reference */}
        <div className="flex-1 overflow-auto bg-white min-h-0">
          <table className="w-full text-xs border-collapse min-w-[42rem]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-300 text-slate-800">
                {['No','Name','Phone No','Address','Type','Total','Last Visit'].map(h => (
                  <th key={h} className="px-3 py-2 text-left font-black border border-slate-400">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center text-slate-400">No customers found</td>
                </tr>
              ) : pageRows.map((c, i) => {
                const isSelected = selectedId === c.id;
                // Abbreviate type to match reference (R-1 for Regular, etc.)
                const typeCode = (c.type ?? '')
                  .replace('Regular', 'R-1')
                  .replace('Instant Charge CC', 'IC-1')
                  .replace('Monthly Charge CC', 'MC-1')
                  .replace('Monthly Charge Check', 'MC-2')
                  .replace('Group Account', 'GRP')
                  .replace('Hotel Guest', 'HTL')
                  .replace('Benefit', 'BEN')
                  .replace('Wholesale', 'WHL')
                  || c.type;
                const fullAddr = [c.address, c.city, c.province, c.postalCode]
                  .filter(Boolean).join(', ') || 'Toronto, Ontario. M5C 1W4';
                return (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`border-b border-slate-200 cursor-pointer transition-colors
                      ${isSelected
                        ? 'bg-yellow-300 text-slate-900 font-semibold'
                        : i % 2 === 0
                          ? 'bg-white hover:bg-yellow-50 text-slate-800'
                          : 'bg-slate-50 hover:bg-yellow-50 text-slate-800'}`}
                  >
                    <td className="px-3 py-2 font-mono border-r border-slate-200">{c.acctNo ?? String(c.id)}</td>
                    <td className="px-3 py-2 border-r border-slate-200">
                      {c.lastName ? `${c.lastName}, ${c.firstName}` : `${c.firstName} ${c.lastName ?? ''}`}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200">{c.phone ?? '(416)000-0000'}</td>
                    <td className="px-3 py-2 border-r border-slate-200 truncate max-w-[14rem]">{fullAddr}</td>
                    <td className="px-3 py-2 border-r border-slate-200 font-bold">{typeCode}</td>
                    <td className="px-3 py-2 border-r border-slate-200 font-mono text-right">{Number(c.revenue ?? 0).toFixed(2)}</td>
                    <td className="px-3 py-2 text-center">{c.lastVisit ?? 'N/A'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom action bar — View.Customer | ◀◀ ◀ ▶ ▶▶ | Print | Close */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">

        {/* View Customer */}
        <button
          onClick={() => selectedId && setLocation(`/customer-detail?customerId=${selectedId}`)}
          disabled={!selectedId}
          className="flex flex-col items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-700 border-2 border-slate-500 hover:border-orange-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all min-w-[5rem] group"
        >
          <span className="text-xl">🔍</span>
          <span className="text-[10px] font-bold text-slate-300 group-hover:text-orange-300 transition-colors">View.Customer</span>
        </button>

        {/* Pagination — first ◀◀ prev ◀ next ▶ last ▶▶ */}
        <div className="flex gap-1.5 mx-2">
          {[
            { icon: '◀◀', label: 'First',    action: () => setPage(0) },
            { icon: '◀',  label: 'Prev',     action: () => setPage(p => Math.max(0, p - 1)) },
            { icon: '▶',  label: 'Next',     action: () => setPage(p => Math.min(totalPages - 1, p + 1)) },
            { icon: '▶▶', label: 'Last',     action: () => setPage(totalPages - 1) },
          ].map(btn => (
            <button
              key={btn.label}
              onClick={btn.action}
              title={btn.label}
              className="w-10 h-10 rounded-xl bg-slate-700 border-2 border-slate-500 flex items-center justify-center text-blue-400 font-black text-sm hover:border-blue-400 hover:bg-slate-600 transition-all active:scale-95"
            >
              {btn.icon}
            </button>
          ))}
        </div>

        {/* Page indicator */}
        <span className="text-xs text-slate-400 font-mono">
          {totalPages > 1 ? `${page + 1} / ${totalPages}` : ''}
        </span>

        <div className="flex-1" />

        {/* Print */}
        <button
          onClick={() => window.print()}
          className="flex flex-col items-center justify-center gap-1 px-4 py-2 rounded-xl bg-slate-700 border-2 border-slate-500 hover:border-slate-300 transition-all"
        >
          <span className="text-xl">🖨️</span>
          <span className="text-[10px] font-bold text-slate-300">Print</span>
        </button>

        {/* Close — green circle, matching reference */}
        <button
          onClick={onClose}
          className="flex flex-col items-center justify-center gap-1 px-4 py-2 rounded-xl bg-slate-700 border-2 border-slate-500 hover:border-green-500 transition-all group"
        >
          <span className="w-8 h-8 rounded-full bg-green-500 group-hover:bg-green-600 flex items-center justify-center text-white text-sm font-black transition-colors">●</span>
          <span className="text-[10px] font-bold text-slate-300">Close</span>
        </button>
      </div>
    </div>
  );
}

/* ── credit card history ─────────────────────────────────────────────────── */
function CreditCardHistory({ customers }: { customers: Customer[] }) {
  const [, setLocation] = useLocation();
  const [digits,      setDigits]      = useState('');
  const [showResults, setShowResults] = useState(false);
  const [results,     setResults]     = useState<Customer[]>([]);
  const [selectedId,  setSelectedId]  = useState<number | null>(null);
  const [page,        setPage]        = useState(0);

  const KEYS = ['7','8','9','4','5','6','1','2','3','C','0','?'];

  const press = (k: string) => {
    if (k === 'C') { setDigits(''); return; }
    if (k === '?') return;
    if (digits.length < 4) setDigits(d => d + k);
  };

  const handleEnter = () => {
    if (!digits) return;
    // Filter customers whose card on file ends in these digits (or acctNo for demo)
    const filtered = customers.filter(c =>
      String(c.acctNo ?? '').endsWith(digits) ||
      String(c.phone  ?? '').replace(/\D/g,'').endsWith(digits)
    );
    setResults(filtered);
    setSelectedId(null);
    setPage(0);
    setShowResults(true);
  };

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const pageRows   = results.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  if (showResults) {
    return (
      <div className="flex flex-col flex-1 min-h-0 gap-2">
        {/* purple-bordered white results table — same as Customer results */}
        <div className="flex-1 rounded-xl border-4 border-purple-600 overflow-hidden flex flex-col min-h-0 bg-white">
          <div className="px-3 py-1 bg-white shrink-0 border-b border-purple-200 flex items-center gap-3">
            <span className="text-xs font-black text-purple-700">{results.length} Count</span>
            <span className="text-xs text-slate-400">Card ending in <strong className="font-mono text-slate-600">••••{digits}</strong></span>
          </div>
          <div className="flex-1 overflow-auto bg-white min-h-0">
            <table className="w-full text-xs border-collapse min-w-[42rem]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-300 text-slate-800">
                  {['No','Name','Phone No','Address','Type','Total','Last Visit'].map(h => (
                    <th key={h} className="px-3 py-2 text-left font-black border border-slate-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-16 text-center text-slate-400">No matching card records found</td></tr>
                ) : pageRows.map((c, i) => {
                  const isSelected = selectedId === c.id;
                  const typeCode = (c.type ?? '').replace('Regular','R-1').replace('Instant Charge CC','IC-1')
                    .replace('Monthly Charge CC','MC-1').replace('Monthly Charge Check','MC-2')
                    .replace('Group Account','GRP').replace('Hotel Guest','HTL')
                    .replace('Benefit','BEN').replace('Wholesale','WHL') || c.type;
                  const fullAddr = [c.address, c.city, c.province, c.postalCode].filter(Boolean).join(', ')
                    || 'Toronto, Ontario. M5C 1W4';
                  return (
                    <tr key={c.id} onClick={() => setSelectedId(c.id)}
                      className={`border-b border-slate-200 cursor-pointer transition-colors
                        ${isSelected ? 'bg-yellow-300 text-slate-900 font-semibold'
                          : i % 2 === 0 ? 'bg-white hover:bg-yellow-50 text-slate-800'
                                        : 'bg-slate-50 hover:bg-yellow-50 text-slate-800'}`}>
                      <td className="px-3 py-2 font-mono border-r border-slate-200">{c.acctNo ?? String(c.id)}</td>
                      <td className="px-3 py-2 border-r border-slate-200">
                        {c.lastName ? `${c.lastName}, ${c.firstName}` : `${c.firstName} ${c.lastName ?? ''}`}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-200">{c.phone ?? '—'}</td>
                      <td className="px-3 py-2 border-r border-slate-200 truncate max-w-[12rem]">{fullAddr}</td>
                      <td className="px-3 py-2 border-r border-slate-200 font-bold">{typeCode}</td>
                      <td className="px-3 py-2 border-r border-slate-200 font-mono text-right">{Number(c.revenue ?? 0).toFixed(2)}</td>
                      <td className="px-3 py-2 text-center">{c.lastVisit ?? 'N/A'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bottom bar — same style as Customer results */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button onClick={() => selectedId && setLocation(`/customer-detail?customerId=${selectedId}`)}
            disabled={!selectedId}
            className="flex flex-col items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-700 border-2 border-slate-500 hover:border-orange-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all min-w-[5rem] group">
            <span className="text-xl">🔍</span>
            <span className="text-[10px] font-bold text-slate-300 group-hover:text-orange-300 transition-colors">View.Customer</span>
          </button>
          <div className="flex gap-1.5 mx-2">
            {[{icon:'◀◀',action:()=>setPage(0)},{icon:'◀',action:()=>setPage(p=>Math.max(0,p-1))},
              {icon:'▶',action:()=>setPage(p=>Math.min(totalPages-1,p+1))},{icon:'▶▶',action:()=>setPage(totalPages-1)}]
              .map(b => (
                <button key={b.icon} onClick={b.action}
                  className="w-10 h-10 rounded-xl bg-slate-700 border-2 border-slate-500 flex items-center justify-center text-blue-400 font-black text-sm hover:border-blue-400 hover:bg-slate-600 transition-all active:scale-95">
                  {b.icon}
                </button>
              ))}
          </div>
          {totalPages > 1 && <span className="text-xs text-slate-400 font-mono">{page+1}/{totalPages}</span>}
          <div className="flex-1" />
          <button onClick={() => window.print()}
            className="flex flex-col items-center justify-center gap-1 px-4 py-2 rounded-xl bg-slate-700 border-2 border-slate-500 hover:border-slate-300 transition-all">
            <span className="text-xl">🖨️</span>
            <span className="text-[10px] font-bold text-slate-300">Print</span>
          </button>
          <button onClick={() => { setShowResults(false); setDigits(''); }}
            className="flex flex-col items-center justify-center gap-1 px-4 py-2 rounded-xl bg-slate-700 border-2 border-slate-500 hover:border-green-500 transition-all group">
            <span className="w-8 h-8 rounded-full bg-green-500 group-hover:bg-green-600 flex items-center justify-center text-white text-sm font-black transition-colors">●</span>
            <span className="text-[10px] font-bold text-slate-300">Close</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Purple content area matching reference */}
      <div className="flex-1 rounded-xl flex items-center gap-10 px-8" style={{ background: '#5b3e8a' }}>

        {/* Numeric keypad — matching reference exactly */}
        <div className="flex flex-col gap-1.5 shrink-0">
          {/* Rows: 7 8 9 / 4 5 6 / 1 2 3 / C 0 ? */}
          {[['7','8','9'],['4','5','6'],['1','2','3'],['C','0','?']].map((row, ri) => (
            <div key={ri} className="flex gap-1.5">
              {row.map(k => (
                <button
                  key={k}
                  onClick={() => press(k)}
                  className={`w-16 h-14 rounded-xl font-black text-xl transition-all active:scale-95
                    ${k === '?'
                      ? 'bg-slate-600/60 text-slate-500 border-2 border-slate-600 cursor-default'
                      : k === 'C'
                        ? 'bg-slate-600 border-2 border-slate-500 text-slate-200 hover:bg-red-700 hover:border-red-500 hover:text-white'
                        : 'bg-slate-700 border-2 border-slate-500 text-white hover:bg-slate-500 hover:border-slate-300'}`}
                >
                  {k}
                </button>
              ))}
            </div>
          ))}

          {/* Enter button */}
          <button
            onClick={handleEnter}
            disabled={!digits}
            className="mt-1 w-full py-3 rounded-xl bg-slate-600 border-2 border-slate-500 text-slate-200 font-black text-base flex items-center justify-center gap-2 hover:border-orange-500 hover:bg-slate-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95"
          >
            Enter <span className="text-green-400 text-xl">↩</span>
          </button>
        </div>

        {/* Right side — label + yellow digit display */}
        <div className="flex flex-col items-start gap-4">
          <div className="flex items-center gap-4">
            <span className="text-white font-bold text-base">Enter Last 4 Digit</span>
            {/* Yellow input display — matching reference */}
            <div className="w-24 h-10 bg-yellow-300 border-2 border-yellow-500 rounded flex items-center justify-center font-mono font-black text-xl text-slate-800 tracking-widest select-none">
              {digits || ''}
            </div>
          </div>
          {digits.length > 0 && (
            <p className="text-purple-200 text-xs">
              {4 - digits.length > 0
                ? `Enter ${4 - digits.length} more digit${4 - digits.length !== 1 ? 's' : ''}`
                : 'Press Enter to search'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── main page ────────────────────────────────────────────────────────────── */
export default function ManagerSearch() {
  const [, setLocation]   = useLocation();
  const { data: raw = [] } = useListCustomers();
  const customers          = raw as Customer[];
  const reportDate = useMemo(() => businessMonth(new Date()), []);
  const clerkTicketQuery = useMemo(() => {
    // The API treats timestamp boundaries literally, so DST cannot move
    // tickets between reporting months.
    const { start, end } = torontoMonthBoundaries(reportDate);
    return { dateFrom: start.toISOString(), dateTo: end.toISOString() };
  }, [reportDate]);
  const { data: staff = [], isLoading: isStaffLoading } = useListUsers();
  const { data: clerkTickets = [], isLoading: isTicketsLoading } = useListTickets(clerkTicketQuery);

  const [sideTab,   setSideTab]   = useState<SideTab>('1');
  const [topTab,    setTopTab]    = useState<TopTab>('type');
  const [selType,   setSelType]   = useState('101');
  const [editedDateRange, setEditedDateRange] = useState<EditedDateRange>('today');
  const editedRangeStart = startOfEditedDateRange(editedDateRange);
  const { data: rawTickets = [] } = useListTickets({
    editedOnly: true,
    dateFrom: editedRangeStart.toISOString(),
  });
  const tickets = rawTickets as Ticket[];

  // name tab
  const [firstName, setFirstName] = useState('');
  const [lastName,  setLastName]  = useState('');
  // address tab
  const [street,    setStreet]    = useState('');
  const [city,      setCity]      = useState('');
  // phone tab
  const [phone,     setPhone]     = useState('');
  // card tab
  const [cardNo,    setCardNo]    = useState('');

  const [showResults, setShowResults] = useState(false);
  const [results,     setResults]     = useState<Customer[]>([]);

  /* When Report tab is clicked, navigate immediately */
  const handleSideTab = (id: SideTab) => {
    if (id === '6') { setLocation('/manager/graphs'); return; }
    setSideTab(id);
    setShowResults(false);
    setTopTab('type');
  };

  const runSearch = () => {
    let filtered = customers;
    if (topTab === 'type' && selType !== '101') {
      // Map numbered types to string types
      const typeMap: Record<string, string> = {
        '102': 'Regular',
        '103': 'Instant Charge CC',
        '104': 'Monthly Charge CC',
        '105': 'Monthly Charge Check',
        '106': 'Group Account',
        '107': 'Hotel Guest',
        '108': 'Benefit',
        '109': 'Wholesale',
        '110': 'Disabled',
      };
      const t = typeMap[selType];
      if (t) filtered = customers.filter(c => c.type === t);
    } else if (topTab === 'name') {
      filtered = customers.filter(c => {
        const fn = (c.firstName ?? '').toLowerCase();
        const ln = (c.lastName  ?? '').toLowerCase();
        return (!firstName || fn.includes(firstName.toLowerCase()))
            && (!lastName  || ln.includes(lastName.toLowerCase()));
      });
    } else if (topTab === 'address') {
      filtered = customers.filter(c => {
        const addr = (c.address ?? '').toLowerCase();
        return (!street || addr.includes(street.toLowerCase()))
            && (!city   || addr.includes(city.toLowerCase()));
      });
    } else if (topTab === 'phone') {
      filtered = customers.filter(c =>
        (c.phone ?? '').replace(/\D/g,'').includes(phone.replace(/\D/g,''))
      );
    }
    setResults(filtered);
    setShowResults(true);
  };

  /* ── content area for Customer tab ── */
  const customerContent = () => {
    if (showResults) {
      return (
        <ResultsView
          customers={results}
          onClose={() => setShowResults(false)}
        />
      );
    }

    return (
      <div className="flex flex-col flex-1 min-h-0">
        {/* Type list (purple bg matching reference) */}
        {topTab === 'type' && (
          <div className="flex-1 rounded-xl overflow-hidden" style={{ background: '#5b3e8a' }}>
            <div className="flex flex-col gap-1.5 p-3 h-full overflow-y-auto">
              {CUSTOMER_TYPES.map(t => (
                <TypeRow key={t.id} id={t.id} label={t.label}
                  active={selType === t.id}
                  onClick={() => setSelType(t.id)} />
              ))}
            </div>
          </div>
        )}

        {topTab === 'name' && (
          <div className="flex-1 rounded-xl p-6 flex flex-col gap-4" style={{ background: '#5b3e8a' }}>
            <Field label="First Name" placeholder="First name…" />
            <Field label="Last Name"  placeholder="Last name…" />
          </div>
        )}

        {topTab === 'address' && (
          <div className="flex-1 rounded-xl p-6 flex flex-col gap-4" style={{ background: '#5b3e8a' }}>
            <Field label="Street"   placeholder="Street address…" />
            <Field label="City"     placeholder="City…" />
            <Field label="Postal"   placeholder="Postal / ZIP code…" />
          </div>
        )}

        {topTab === 'phone' && (
          <div className="flex-1 rounded-xl p-6 flex flex-col gap-4" style={{ background: '#5b3e8a' }}>
            <Field label="Phone No" placeholder="416-…" type="tel" />
          </div>
        )}

        {topTab === 'card' && (
          <div className="flex-1 rounded-xl p-6 flex flex-col gap-4" style={{ background: '#5b3e8a' }}>
            <Field label="Card No"   placeholder="Last 4 digits…" />
            <Field label="Check No"  placeholder="Cheque number…" />
          </div>
        )}

        {/* Next button — bottom right, matching reference */}
        <div className="flex justify-end mt-3">
          <button
            onClick={runSearch}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-600 border-2 border-slate-500 text-white font-black text-sm hover:border-orange-500 hover:bg-slate-500 transition-all active:scale-95"
          >
            Next →
          </button>
        </div>
      </div>
    );
  };

  /* ── Pickup-Delivery view (tab 3) ── */
  const PickupDeliveryView = () => {
    const [pdFilter, setPdFilter] = React.useState<'ready' | 'closed'>('ready');
    const { data: pdTickets = [], isLoading } = useListTickets({ status: pdFilter });
    const today = new Date().toISOString().split('T')[0];
    const displayed = pdFilter === 'closed'
      ? pdTickets.filter((t: any) => (t.updatedAt ?? t.createdAt ?? '').startsWith(today))
      : pdTickets;

    return (
      <div className="flex flex-col flex-1 min-h-0 gap-3">
        {/* Filter pills */}
        <div className="flex gap-2 shrink-0">
          {(['ready', 'closed'] as const).map(f => (
            <button
              key={f}
              onClick={() => setPdFilter(f)}
              className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wide border transition-all ${
                pdFilter === f
                  ? 'bg-orange-500 border-orange-500 text-white'
                  : 'border-slate-600 bg-slate-700/40 text-slate-300 hover:border-slate-400'
              }`}
            >
              {f === 'ready' ? '📦 Awaiting Pickup' : '✅ Picked Up Today'}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="flex-1 rounded-xl overflow-hidden border border-slate-600 flex flex-col" style={{ background: '#1e2535' }}>
          <div className="grid grid-cols-5 gap-2 px-4 py-2.5 text-xs font-black text-slate-400 uppercase tracking-wide border-b border-slate-600" style={{ background: '#252d40' }}>
            <span>Ticket</span><span className="col-span-2">Customer</span><span>Rack</span><span>Ready</span>
          </div>
          <div className="overflow-y-auto flex-1">
            {isLoading ? (
              <div className="text-center text-slate-400 py-10 font-medium">Loading…</div>
            ) : displayed.length === 0 ? (
              <div className="text-center text-slate-500 py-10 font-medium">
                {pdFilter === 'ready' ? 'No tickets awaiting pickup.' : 'No pickups completed today.'}
              </div>
            ) : displayed.map((t: any, i: number) => (
              <div
                key={t.id}
                className={`grid grid-cols-5 gap-2 px-4 py-3 text-sm items-center border-b border-slate-700/50 last:border-0 ${i % 2 === 0 ? '' : 'bg-slate-700/20'}`}
              >
                <span className="font-mono font-black text-orange-400">#{t.ticketNumber ?? t.id}</span>
                <span className="col-span-2 text-slate-200 font-medium truncate">{t.customerName ?? '—'}</span>
                <span className="text-slate-400 font-mono">{t.rackNumber ?? '—'}</span>
                <span className="text-slate-400">{t.readyDate ?? '—'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer count */}
        <div className="text-xs text-slate-400 font-bold shrink-0">
          {displayed.length} ticket{displayed.length !== 1 ? 's' : ''} shown
        </div>
      </div>
    );
  };

  /* ── Shoe / ticket search view (tab 4) ── */
  const ShoeSearchView = () => {
    const [q, setQ] = React.useState('');
    const [catFilter, setCatFilter] = React.useState('');
    const { data: allTickets = [], isLoading } = useListTickets({ status: 'open' });

    const SERVICE_CATS = ['Repair', 'Cleaning', 'Alteration', 'Shine', 'Other'];
    const filtered = allTickets.filter((t: any) => {
      const desc = ((t.description ?? '') + ' ' + (t.items?.map((i: any) => i.description).join(' ') ?? '')).toLowerCase();
      const matchQ = !q.trim() || desc.includes(q.toLowerCase()) || String(t.ticketNumber ?? t.id).includes(q);
      const matchCat = !catFilter || desc.includes(catFilter.toLowerCase());
      return matchQ && matchCat;
    });

    return (
      <div className="flex flex-col flex-1 min-h-0 gap-3">
        {/* Search bar */}
        <div className="flex gap-2 shrink-0">
          <input
            type="text"
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search by description, ticket #, or colour…"
            className="flex-1 bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
          />
          {q && (
            <button onClick={() => setQ('')} className="px-3 py-2 text-slate-400 hover:text-white text-sm">✕</button>
          )}
        </div>

        {/* Category pills */}
        <div className="flex gap-2 flex-wrap shrink-0">
          {SERVICE_CATS.map(cat => (
            <button
              key={cat}
              onClick={() => setCatFilter(catFilter === cat ? '' : cat)}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition-all ${
                catFilter === cat
                  ? 'bg-orange-500 border-orange-500 text-white'
                  : 'border-slate-600 bg-slate-700/40 text-slate-300 hover:border-slate-400'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="flex-1 rounded-xl overflow-hidden border border-slate-600 flex flex-col" style={{ background: '#1e2535' }}>
          <div className="grid grid-cols-5 gap-2 px-4 py-2.5 text-xs font-black text-slate-400 uppercase tracking-wide border-b border-slate-600" style={{ background: '#252d40' }}>
            <span>Ticket</span><span className="col-span-2">Customer</span><span>Rack</span><span>Ready</span>
          </div>
          <div className="overflow-y-auto flex-1">
            {isLoading ? (
              <div className="text-center text-slate-400 py-10 font-medium">Loading…</div>
            ) : filtered.length === 0 ? (
              <div className="text-center text-slate-500 py-10 font-medium">
                {q || catFilter ? 'No tickets match your search.' : 'No open tickets.'}
              </div>
            ) : filtered.map((t: any, i: number) => (
              <div
                key={t.id}
                className={`grid grid-cols-5 gap-2 px-4 py-3 text-sm items-center border-b border-slate-700/50 last:border-0 ${i % 2 === 0 ? '' : 'bg-slate-700/20'}`}
              >
                <span className="font-mono font-black text-orange-400">#{t.ticketNumber ?? t.id}</span>
                <span className="col-span-2 text-slate-200 font-medium truncate">{t.customerName ?? '—'}</span>
                <span className="text-slate-400 font-mono">{t.rackNumber ?? '—'}</span>
                <span className="text-slate-400">{t.readyDate ?? '—'}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-400 font-bold shrink-0">
          {filtered.length} of {allTickets.length} open tickets
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col md:flex-row h-full bg-slate-900 overflow-hidden">

      {/* ── SIDEBAR — horizontal scrollable strip on phones, vertical on md+ ── */}
      <div className="w-full md:w-48 bg-slate-800 border-b md:border-b-0 md:border-r border-slate-600 flex flex-row md:flex-col shrink-0">
        {/* Header badge — hidden on phone strip to save space */}
        <div className="px-3 py-3 border-r md:border-r-0 md:border-b border-slate-600 hidden md:flex items-center">
          <span className="px-2.5 py-1 rounded text-xs font-black uppercase tracking-widest text-white"
                style={{ background: 'linear-gradient(135deg,#f97316,#ea580c)' }}>
            Search
          </span>
        </div>
        {/* Tab list — row on phone, column on md+ */}
        <div className="flex flex-row md:flex-col gap-1 p-2 flex-1 overflow-x-auto md:overflow-x-visible">
          {SIDE_TABS.map(t => (
            <button
              key={t.id}
              onClick={() => handleSideTab(t.id as SideTab)}
              className={`flex items-center gap-0 rounded overflow-hidden border text-left transition-all shrink-0
                ${sideTab === t.id
                  ? 'border-orange-500 bg-slate-700'
                  : 'border-slate-600 bg-slate-700/40 hover:border-slate-500'}`}
            >
              <span className={`shrink-0 w-7 py-2.5 md:py-3 text-center text-xs font-black
                ${sideTab === t.id ? 'bg-orange-500 text-white' : 'bg-slate-600 text-slate-400'}`}>
                {t.id}
              </span>
              <span className={`px-2 md:px-3 text-xs font-bold leading-tight whitespace-nowrap
                ${sideTab === t.id ? 'text-white' : 'text-slate-300'}`}>
                {t.label}
              </span>
            </button>
          ))}
        </div>

        {/* Back to Manager — hidden on phone strip */}
        <div className="p-2 border-t border-slate-600 hidden md:block">
          <button
            onClick={() => setLocation('/manager')}
            className="w-full px-3 py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-orange-400 hover:bg-slate-700 transition-colors text-left"
          >
            ← Manager
          </button>
        </div>
      </div>

      {/* ── MAIN AREA ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden p-3 sm:p-4 gap-3">

        {/* Top tab bar — only shown for Customer tab, wraps on small screens */}
        {sideTab === '1' && (
          <div className="flex flex-wrap gap-1 sm:gap-2 shrink-0">
            {TOP_TABS.map(t => (
              <button
                key={t.id}
                onClick={() => { setTopTab(t.id); setShowResults(false); }}
                className={`flex flex-col items-center gap-1 px-3 sm:px-5 py-2 rounded-xl border-2 font-bold text-xs transition-all
                  ${topTab === t.id
                    ? 'border-orange-500 bg-orange-500/20 text-orange-300'
                    : 'border-slate-600 bg-slate-800 text-slate-300 hover:border-slate-400'}`}
              >
                <span className="text-lg sm:text-xl">{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Dynamic content */}
        <div className="flex flex-col flex-1 min-h-0">
          {sideTab === '1' && customerContent()}

          {sideTab === '2' && (
            <EditedTicketsView
              tickets={tickets}
              dateRange={editedDateRange}
              onDateRangeChange={setEditedDateRange}
            />
          )}

          {sideTab === '3' && <PickupDeliveryView />}

          {sideTab === '4' && <ShoeSearchView />}

          {sideTab === '5' && (
            <ClerkEvaluation
              users={staff}
                tickets={clerkTickets}
              reportDate={reportDate}
              isLoading={isStaffLoading || isTicketsLoading}
            />
          )}

          {sideTab === '7' && (
            <CreditCardHistory customers={customers} />
          )}
        </div>
      </div>
    </div>
  );
}

type ClerkSummary = {
  user: User;
  tickets: Ticket[];
  ticketCount: number;
  revenue: number;
  average: number;
  topCategory: string;
};

const technicianName = (value: string | null | undefined) =>
  value?.split(/\s+(?:\/|@)\s+/, 1)[0].trim() ?? '';

const categoryName = (code: string, description: string) => SERVICE_NAMES[code] ?? description ?? 'Other';

type ClerkSortKey = 'name' | 'tickets' | 'revenue' | 'average' | 'category';

function ClerkEvaluation({
  users, tickets, reportDate, isLoading,
}: {
  users: User[];
  tickets: Ticket[];
  reportDate: BusinessMonth;
  isLoading: boolean;
}) {
  const [sortKey, setSortKey] = useState<ClerkSortKey>('revenue');
  const [direction, setDirection] = useState<SortDirection>('desc');
  const [selected, setSelected] = useState<ClerkSummary | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const period = businessMonthLabel(reportDate);

  const summaries = useMemo(() => {
    const monthTickets = tickets.filter(ticket => {
      const ticketMonth = businessMonth(new Date(ticket.createdAt));
      return ticketMonth.year === reportDate.year && ticketMonth.month === reportDate.month;
    });
    return users.map(user => {
      const clerkTickets = monthTickets.filter(ticket => normalized(technicianName(ticket.technicianLocation)) === normalized(user.name));
    const revenue = clerkTickets.reduce((sum, ticket) => sum + Number(ticket.total || 0), 0);
    const categories = new Map<string, number>();
    clerkTickets.forEach(ticket => (ticket.items ?? []).forEach(item => {
      const category = categoryName(item.serviceCode, item.description);
      categories.set(category, (categories.get(category) ?? 0) + 1);
    }));
    const topCategory = [...categories.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? '—';
      return { user, tickets: clerkTickets, ticketCount: clerkTickets.length, revenue, average: clerkTickets.length ? revenue / clerkTickets.length : 0, topCategory };
    });
  }, [reportDate, tickets, users]);

  const sorted = useMemo(() => [...summaries].sort((a, b) => {
    const values: Record<ClerkSortKey, string | number> = {
      name: a.user.name, tickets: a.ticketCount, revenue: a.revenue, average: a.average, category: a.topCategory,
    };
    const otherValues: Record<ClerkSortKey, string | number> = {
      name: b.user.name, tickets: b.ticketCount, revenue: b.revenue, average: b.average, category: b.topCategory,
    };
    const comparison = typeof values[sortKey] === 'string'
      ? String(values[sortKey]).localeCompare(String(otherValues[sortKey]))
      : Number(values[sortKey]) - Number(otherValues[sortKey]);
    return direction === 'asc' ? comparison : -comparison;
  }), [direction, sortKey, summaries]);

  const setSort = (key: ClerkSortKey) => {
    if (key === sortKey) setDirection(value => value === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setDirection(key === 'name' || key === 'category' ? 'asc' : 'desc'); }
  };

  const printSummary = () => {
    const printWindow = openPrintWindow();
    if (!printWindow || !printRef.current) return;
    printWindow.document.write(`<!doctype html><html><head><title>Clerk Evaluation — ${period}</title><style>
      @page { margin: .5in; } body { font: 12px Arial; color: #111827; } h1 { font-size: 22px; } table { width: 100%; border-collapse: collapse; } th, td { border: 1px solid #9ca3af; padding: 7px; text-align: left; } th { background: #e5e7eb; } .num { text-align: right; }
    </style></head><body>${printRef.current.innerHTML}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 250);
  };

  const headers: Array<[ClerkSortKey, string]> = [
    ['name', 'Name'], ['tickets', 'Tickets This Month'], ['revenue', 'Revenue This Month'],
    ['average', 'Avg Ticket Value'], ['category', 'Top Service Category'],
  ];
  const totalTickets = summaries.reduce((sum, summary) => sum + summary.ticketCount, 0);
  const totalRevenue = summaries.reduce((sum, summary) => sum + summary.revenue, 0);

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-sm font-black text-purple-200 uppercase tracking-widest">Clerk Evaluation</div>
          <p className="text-xs text-slate-400 mt-1">Active staff performance for {period}. Select a row for ticket history.</p>
        </div>
        <button onClick={printSummary} disabled={isLoading} className="px-4 py-2 rounded-xl bg-slate-700 border-2 border-slate-500 text-xs font-black text-white hover:border-orange-500 disabled:opacity-40">🖨️ Print Summary</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 shrink-0">
        {[
          ['Active Staff', summaries.length], ['Tickets This Month', totalTickets], ['Revenue This Month', money(totalRevenue)],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl bg-slate-800 border border-slate-600 px-4 py-3">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{label}</div>
            <div className="mt-1 text-lg text-white font-black">{value}</div>
          </div>
        ))}
      </div>

      <div className="flex-1 min-h-0 rounded-xl border-4 border-purple-600 overflow-auto bg-white">
        {isLoading ? <div className="h-full flex items-center justify-center text-slate-500">Loading staff performance…</div> : (
          <table className="w-full text-xs border-collapse min-w-[36rem]">
            <thead className="sticky top-0 z-10"><tr className="bg-slate-300 text-slate-800">
              {headers.map(([key, label]) => <th key={key} className="px-3 py-2 text-left border border-slate-400 font-black">
                <button onClick={() => setSort(key)} className="hover:text-orange-700">{label}{sortKey === key ? direction === 'asc' ? ' ↑' : ' ↓' : ''}</button>
              </th>)}
            </tr></thead>
            <tbody>{sorted.map((summary, index) => (
              <tr key={summary.user.id} onClick={() => setSelected(summary)} className={`cursor-pointer border-b border-slate-200 ${selected?.user.id === summary.user.id ? 'bg-yellow-300' : index % 2 ? 'bg-slate-50 hover:bg-yellow-50' : 'hover:bg-yellow-50'}`}>
                <td className="px-3 py-3 border-r border-slate-200 font-bold">{summary.user.name}<span className="block text-[10px] font-normal text-slate-500">{summary.user.role}</span></td>
                <td className="px-3 py-3 border-r border-slate-200 text-right font-mono">{summary.ticketCount}</td>
                <td className="px-3 py-3 border-r border-slate-200 text-right font-mono">{money(summary.revenue)}</td>
                <td className="px-3 py-3 border-r border-slate-200 text-right font-mono">{money(summary.average)}</td>
                <td className="px-3 py-3">{summary.topCategory}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <div ref={printRef} className="hidden">
        <h1>Clerk Evaluation</h1><p>Performance summary for {period}</p>
        <table><thead><tr><th>Name</th><th>Tickets This Month</th><th>Revenue This Month</th><th>Avg Ticket Value</th><th>Top Service Category</th></tr></thead>
          <tbody>{sorted.map(summary => <tr key={summary.user.id}><td>{summary.user.name}</td><td className="num">{summary.ticketCount}</td><td className="num">{money(summary.revenue)}</td><td className="num">{money(summary.average)}</td><td>{summary.topCategory}</td></tr>)}</tbody>
        </table>
      </div>

      {selected && <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70" onClick={() => setSelected(null)}>
        <div className="bg-white w-full max-w-3xl max-h-[85vh] rounded-2xl overflow-hidden flex flex-col" onClick={event => event.stopPropagation()}>
          <div className="bg-slate-800 text-white px-5 py-4 flex justify-between"><div><h2 className="font-black text-lg">{selected.user.name}</h2><p className="text-xs text-slate-300">{selected.ticketCount} tickets · {money(selected.revenue)} in {period}</p></div><button onClick={() => setSelected(null)} className="text-2xl">&times;</button></div>
          <div className="overflow-y-auto p-4">{selected.tickets.length === 0 ? <p className="py-12 text-center text-slate-500">No tickets assigned in {period}.</p> : <table className="w-full text-xs border-collapse"><thead><tr className="bg-slate-200"><th className="p-2 text-left">Ticket</th><th className="p-2 text-left">Date</th><th className="p-2 text-left">Status</th><th className="p-2 text-left">Services</th><th className="p-2 text-right">Total</th></tr></thead><tbody>{[...selected.tickets].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(ticket => <tr key={ticket.id} className="border-b border-slate-200"><td className="p-2 font-mono">{ticket.ticketNo}</td><td className="p-2">{new Date(ticket.createdAt).toLocaleDateString()}</td><td className="p-2 capitalize">{ticket.status}</td><td className="p-2">{(ticket.items ?? []).map(item => categoryName(item.serviceCode, item.description)).join(', ') || '—'}</td><td className="p-2 text-right font-mono">{money(Number(ticket.total || 0))}</td></tr>)}</tbody></table>}</div>
        </div>
      </div>}
    </div>
  );
}


const money = (value: number) => `$${value.toFixed(2)}`;

const normalized = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();

type SortDirection = 'asc' | 'desc';
