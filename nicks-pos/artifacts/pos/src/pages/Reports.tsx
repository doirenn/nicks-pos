import React, { useState } from 'react';
import { DateInput } from '@/components/DateInput';
import {
  useGetSalesSummary,
  useGetPaymentJournal,
  useListTickets,
  useListCustomers,
  useListSalesItems,
} from '@workspace/api-client-react';

/* ── report catalogue ────────────────────────────────────────────────────── */
type ReportId =
  | 'sales-summary' | 'payment-journal' | 'by-item' | 'by-category'
  | 'by-hour' | 'job-summary' | 'void-tickets' | 'cash-drawer'
  | 'customer-list' | 'customer-history' | 'driver-manifest' | 'open-tickets';

interface ReportDef {
  id: ReportId;
  label: string;
  icon: string;
  live: boolean; // true = real data available
  description: string;
}

const CATEGORIES: { name: string; reports: ReportDef[] }[] = [
  {
    name: 'Sales Reports',
    reports: [
      { id: 'sales-summary',   label: 'Summary',       icon: '📈', live: true,  description: 'Total revenue, ticket count, items sold, and average order value for the selected period.' },
      { id: 'payment-journal', label: 'Journal',        icon: '📒', live: true,  description: 'Full transaction log with payment method, amount, ticket, and timestamp.' },
      { id: 'by-item',        label: 'By Item',        icon: '🏷️', live: true,  description: 'Revenue and unit count broken down by individual service or product.' },
      { id: 'by-category',    label: 'By Category',    icon: '📂', live: true,  description: 'Revenue grouped by service category (Repair, Cleaning, Alteration, etc.).' },
      { id: 'by-hour',        label: 'By Hour',        icon: '🕐', live: false, description: 'Drop-off and pickup volume by hour of day. Requires hourly timestamp data.' },
      { id: 'job-summary',    label: 'Job Summary',    icon: '🔨', live: true,  description: 'Open and completed jobs with technician assignments for the selected period.' },
    ],
  },
  {
    name: 'Counter Reports',
    reports: [
      { id: 'payment-journal', label: 'Payment Journal', icon: '💳', live: true,  description: 'All payment transactions including cash, card, and cheque.' },
      { id: 'void-tickets',    label: 'Void Tickets',   icon: '🚫', live: true,  description: 'All tickets voided during the selected period with reason and staff.' },
      { id: 'cash-drawer',     label: 'Cash Drawer',    icon: '🗄️', live: false, description: 'Cash drawer open events. Requires hardware integration.' },
    ],
  },
  {
    name: 'Customer Reports',
    reports: [
      { id: 'customer-list',    label: 'Customer List', icon: '👥', live: true,  description: 'Full customer directory with account type, phone, and balance.' },
      { id: 'customer-history', label: 'History',       icon: '📜', live: true,  description: 'Ticket history for all customers in the selected date range.' },
    ],
  },
  {
    name: 'Delivery',
    reports: [
      { id: 'driver-manifest', label: 'Driver Manifest', icon: '🚚', live: true, description: 'Pickup and delivery route list built from ready tickets and customer addresses.' },
    ],
  },
  {
    name: 'Tickets',
    reports: [
      { id: 'open-tickets', label: 'Open Tickets', icon: '🎫', live: true, description: 'All currently open tickets in the shop with rack, customer, and ready date.' },
    ],
  },
];

/* ── date helpers ────────────────────────────────────────────────────────── */
const today = () => new Date().toISOString().split('T')[0];
const daysAgo = (n: number) =>
  new Date(Date.now() - n * 86_400_000).toISOString().split('T')[0];

/* ── sub-components for live report views ────────────────────────────────── */
function SalesSummaryView({ from, to }: { from: string; to: string }) {
  const { data, isLoading, isError } = useGetSalesSummary({ dateFrom: from, dateTo: to });
  if (isLoading) return <Spinner />;
  if (isError || !data) return <DataError />;
  const rows = [
    ['Total Revenue',    `$${data.totalRevenue.toFixed(2)}`],
    ['Total Tickets',    String(data.totalTickets)],
    ['Items Sold',       String(data.totalItems)],
    ['Avg Order Value',  `$${data.avgOrderValue.toFixed(2)}`],
  ];
  return (
    <div className="flex flex-col gap-0 divide-y divide-bff-border">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between py-3.5 px-1">
          <span className="text-bff-muted font-medium">{label}</span>
          <span className="font-bold font-mono text-bff-nav text-lg">{value}</span>
        </div>
      ))}
    </div>
  );
}

function PaymentJournalView({ from, to }: { from: string; to: string }) {
  const { data = [], isLoading, isError } = useGetPaymentJournal({ dateFrom: from, dateTo: to });
  if (isLoading) return <Spinner />;
  if (isError) return <DataError />;
  if (data.length === 0) return <Empty label="No transactions in this period." />;
  const total = data.reduce((s, p) => s + ((p as any).amount ?? 0), 0);
  return (
    <div className="flex flex-col gap-0">
      <div className="grid grid-cols-4 gap-2 px-3 py-2 bg-bff-surface-2 rounded-lg mb-1 text-xs font-bold text-bff-muted uppercase tracking-wide">
        <span>Date</span><span>Method</span><span>Ticket</span><span className="text-right">Amount</span>
      </div>
      <div className="overflow-y-auto max-h-64 flex flex-col gap-0 divide-y divide-bff-border/50">
        {data.map((p: any, i: number) => (
          <div key={i} className="grid grid-cols-4 gap-2 px-3 py-2.5 text-sm items-center hover:bg-bff-surface-2">
            <span className="text-bff-muted">{p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-CA') : '—'}</span>
            <span className="capitalize font-medium">{p.method ?? '—'}</span>
            <span className="font-mono text-bff-muted">#{p.ticketId ?? '—'}</span>
            <span className="text-right font-bold font-mono text-bff-nav">${((p.amount ?? 0) as number).toFixed(2)}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between pt-3 mt-2 border-t border-bff-border font-bold text-bff-nav px-3">
        <span>{data.length} transactions</span>
        <span className="font-mono">${total.toFixed(2)}</span>
      </div>
    </div>
  );
}

function OpenTicketsView({ from, to }: { from: string; to: string }) {
  const { data: all = [], isLoading } = useListTickets({ status: 'open' });
  const data = all.filter((t: any) => {
    const d = t.createdAt?.split('T')[0] ?? '';
    return d >= from && d <= to;
  });
  if (isLoading) return <Spinner />;
  if (data.length === 0) return <Empty label="No open tickets in this period." />;
  return (
    <div className="flex flex-col gap-0">
      <div className="grid grid-cols-5 gap-2 px-3 py-2 bg-bff-surface-2 rounded-lg mb-1 text-xs font-bold text-bff-muted uppercase tracking-wide">
        <span>Ticket</span><span className="col-span-2">Customer</span><span>Rack</span><span>Ready</span>
      </div>
      <div className="overflow-y-auto max-h-64 flex flex-col divide-y divide-bff-border/50">
        {data.map((t: any) => (
          <div key={t.id} className="grid grid-cols-5 gap-2 px-3 py-2.5 text-sm items-center hover:bg-bff-surface-2">
            <span className="font-mono font-bold text-bff-nav">#{t.ticketNumber ?? t.id}</span>
            <span className="col-span-2 text-bff-text font-medium truncate">{t.customerName ?? '—'}</span>
            <span className="text-bff-muted">{t.rackNumber ?? '—'}</span>
            <span className="text-bff-muted">{t.readyDate ?? '—'}</span>
          </div>
        ))}
      </div>
      <div className="pt-2 mt-1 border-t border-bff-border px-3 text-sm font-bold text-bff-muted">{data.length} open tickets</div>
    </div>
  );
}

function VoidTicketsView({ from, to }: { from: string; to: string }) {
  const { data: all = [], isLoading } = useListTickets({ status: 'void' });
  const data = all.filter((t: any) => {
    const d = t.updatedAt?.split('T')[0] ?? t.createdAt?.split('T')[0] ?? '';
    return d >= from && d <= to;
  });
  if (isLoading) return <Spinner />;
  if (data.length === 0) return <Empty label="No voided tickets in this period." />;
  return (
    <div className="flex flex-col gap-0">
      <div className="grid grid-cols-4 gap-2 px-3 py-2 bg-bff-surface-2 rounded-lg mb-1 text-xs font-bold text-bff-muted uppercase tracking-wide">
        <span>Ticket</span><span className="col-span-2">Customer</span><span>Date</span>
      </div>
      <div className="overflow-y-auto max-h-64 flex flex-col divide-y divide-bff-border/50">
        {data.map((t: any) => (
          <div key={t.id} className="grid grid-cols-4 gap-2 px-3 py-2.5 text-sm items-center hover:bg-bff-surface-2">
            <span className="font-mono font-bold text-red-600">#{t.ticketNumber ?? t.id}</span>
            <span className="col-span-2 text-bff-text">{t.customerName ?? '—'}</span>
            <span className="text-bff-muted">{(t.updatedAt ?? t.createdAt)?.split('T')[0] ?? '—'}</span>
          </div>
        ))}
      </div>
      <div className="pt-2 mt-1 border-t border-bff-border px-3 text-sm font-bold text-bff-muted">{data.length} voided</div>
    </div>
  );
}

function CustomerListView() {
  const { data: customers = [], isLoading } = useListCustomers();
  const [q, setQ] = useState('');
  const filtered = q.trim()
    ? customers.filter((c: any) =>
        `${c.lastName} ${c.firstName}`.toLowerCase().includes(q.toLowerCase()) ||
        c.phone?.includes(q)
      )
    : customers;
  if (isLoading) return <Spinner />;
  if (customers.length === 0) return <Empty label="No customers registered." />;
  return (
    <div className="flex flex-col gap-3">
      <input
        type="text"
        placeholder="Search by name or phone…"
        value={q}
        onChange={e => setQ(e.target.value)}
        className="border border-bff-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent"
      />
      <div className="grid grid-cols-4 gap-2 px-3 py-2 bg-bff-surface-2 rounded-lg text-xs font-bold text-bff-muted uppercase tracking-wide">
        <span className="col-span-2">Name</span><span>Phone</span><span>Type</span>
      </div>
      <div className="overflow-y-auto max-h-52 flex flex-col divide-y divide-bff-border/50">
        {filtered.map((c: any) => (
          <div key={c.id} className="grid grid-cols-4 gap-2 px-3 py-2.5 text-sm items-center hover:bg-bff-surface-2">
            <span className="col-span-2 font-medium text-bff-text">{c.lastName}, {c.firstName}</span>
            <span className="text-bff-muted">{c.phone ?? '—'}</span>
            <span className="text-bff-muted">{c.accountType ?? 'R'}</span>
          </div>
        ))}
      </div>
      <div className="pt-1 border-t border-bff-border px-3 text-sm font-bold text-bff-muted">{filtered.length} customers</div>
    </div>
  );
}

function ByItemView({ from, to }: { from: string; to: string }) {
  const { data: items = [], isLoading } = useListSalesItems({});
  if (isLoading) return <Spinner />;
  if (items.length === 0) return <Empty label="No sales items configured." />;
  return (
    <div className="flex flex-col gap-0">
      <div className="grid grid-cols-4 gap-2 px-3 py-2 bg-bff-surface-2 rounded-lg mb-1 text-xs font-bold text-bff-muted uppercase tracking-wide">
        <span className="col-span-2">Item</span><span>Category</span><span className="text-right">Price</span>
      </div>
      <div className="overflow-y-auto max-h-64 flex flex-col divide-y divide-bff-border/50">
        {items.map((item: any) => (
          <div key={item.id} className="grid grid-cols-4 gap-2 px-3 py-2.5 text-sm items-center hover:bg-bff-surface-2">
            <span className="col-span-2 font-medium text-bff-text">{item.name}</span>
            <span className="text-bff-muted">{item.category ?? '—'}</span>
            <span className="text-right font-bold font-mono text-bff-nav">${((item.price ?? 0) as number).toFixed(2)}</span>
          </div>
        ))}
      </div>
      <div className="pt-2 mt-1 border-t border-bff-border px-3 text-sm font-bold text-bff-muted">{items.length} items</div>
    </div>
  );
}

function ByCategoryView({ from, to }: { from: string; to: string }) {
  const { data: items = [], isLoading } = useListSalesItems({});
  if (isLoading) return <Spinner />;
  const groups: Record<string, { count: number; total: number }> = {};
  items.forEach((item: any) => {
    const cat = item.category ?? 'Uncategorised';
    if (!groups[cat]) groups[cat] = { count: 0, total: 0 };
    groups[cat].count += 1;
    groups[cat].total += item.price ?? 0;
  });
  const rows = Object.entries(groups).sort((a, b) => b[1].total - a[1].total);
  if (rows.length === 0) return <Empty label="No categories found." />;
  return (
    <div className="flex flex-col gap-0">
      <div className="grid grid-cols-3 gap-2 px-3 py-2 bg-bff-surface-2 rounded-lg mb-1 text-xs font-bold text-bff-muted uppercase tracking-wide">
        <span className="col-span-1">Category</span><span>Items</span><span className="text-right">Avg Price</span>
      </div>
      <div className="overflow-y-auto max-h-64 flex flex-col divide-y divide-bff-border/50">
        {rows.map(([cat, { count, total }]) => (
          <div key={cat} className="grid grid-cols-3 gap-2 px-3 py-2.5 text-sm items-center hover:bg-bff-surface-2">
            <span className="font-medium text-bff-text">{cat}</span>
            <span className="text-bff-muted">{count}</span>
            <span className="text-right font-bold font-mono text-bff-nav">${(total / count).toFixed(2)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function JobSummaryView({ from, to }: { from: string; to: string }) {
  const { data: open = [], isLoading: lo } = useListTickets({ status: 'open' });
  const { data: closed = [], isLoading: lc } = useListTickets({ status: 'closed' });
  if (lo || lc) return <Spinner />;
  const filterRange = (arr: any[]) => arr.filter((t: any) => {
    const d = t.createdAt?.split('T')[0] ?? '';
    return d >= from && d <= to;
  });
  const openPeriod = filterRange(open);
  const closedPeriod = filterRange(closed);
  const rows = [
    ['Open jobs in period',     String(openPeriod.length)],
    ['Completed in period',     String(closedPeriod.length)],
    ['Total in period',         String(openPeriod.length + closedPeriod.length)],
    ['Completion rate',         openPeriod.length + closedPeriod.length > 0
      ? `${Math.round((closedPeriod.length / (openPeriod.length + closedPeriod.length)) * 100)}%`
      : 'N/A'],
  ];
  return (
    <div className="flex flex-col gap-0 divide-y divide-bff-border">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between py-3 px-1">
          <span className="text-bff-muted font-medium">{label}</span>
          <span className="font-bold font-mono text-bff-nav text-lg">{value}</span>
        </div>
      ))}
    </div>
  );
}

function CustomerHistoryView({ from, to }: { from: string; to: string }) {
  const { data: all = [], isLoading } = useListTickets({});
  const data = all.filter((t: any) => {
    const d = t.createdAt?.split('T')[0] ?? '';
    return d >= from && d <= to;
  });
  if (isLoading) return <Spinner />;
  if (data.length === 0) return <Empty label="No tickets in this period." />;
  // Group by customer
  const byCustomer: Record<string, any[]> = {};
  data.forEach((t: any) => {
    const key = t.customerName ?? `#${t.customerId}`;
    if (!byCustomer[key]) byCustomer[key] = [];
    byCustomer[key].push(t);
  });
  return (
    <div className="flex flex-col gap-2 overflow-y-auto max-h-72">
      {Object.entries(byCustomer).map(([name, tickets]) => (
        <div key={name} className="border border-bff-border rounded-lg overflow-hidden">
          <div className="px-3 py-2 bg-bff-surface-2 font-bold text-sm text-bff-nav flex justify-between">
            <span>{name}</span>
            <span className="text-bff-muted font-normal">{tickets.length} ticket{tickets.length > 1 ? 's' : ''}</span>
          </div>
          {tickets.map((t: any) => (
            <div key={t.id} className="px-3 py-2 text-sm flex justify-between border-t border-bff-border/50 hover:bg-bff-surface-2">
              <span className="font-mono text-bff-muted">#{t.ticketNumber ?? t.id}</span>
              <span className="capitalize text-bff-muted">{t.status}</span>
              <span className="text-bff-muted">{t.createdAt?.split('T')[0] ?? '—'}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ── shared micro-components ────────────────────────────────────────────── */
function Spinner() {
  return <div className="flex items-center justify-center py-10 text-bff-muted font-medium">Loading…</div>;
}
function DataError() {
  return <div className="flex items-center justify-center py-10 text-red-500 font-medium">Failed to load data.</div>;
}
function Empty({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-bff-muted">
      <span className="text-4xl opacity-30">📭</span>
      <span className="font-medium text-sm">{label}</span>
    </div>
  );
}
function ComingSoon({ description }: { description: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <div className="w-14 h-14 rounded-2xl bg-bff-surface-2 border border-bff-border flex items-center justify-center text-3xl">🔜</div>
      <div>
        <p className="font-bold text-bff-text mb-1">Report Not Yet Available</p>
        <p className="text-sm text-bff-muted max-w-xs">{description}</p>
      </div>
    </div>
  );
}

function DriverManifestView() {
  const { data: tickets = [], isLoading } = useListTickets({ status: 'ready' });
  const { data: customers = [] } = useListCustomers();
  if (isLoading) return <Spinner />;
  const byId = new Map(customers.map((c: any) => [c.id, c]));
  const rows = tickets.map((t: any) => {
    const c = byId.get(t.customerId);
    const name = c ? `${c.firstName} ${c.lastName}` : `Customer #${t.customerId}`;
    const address = [c?.address, c?.city].filter(Boolean).join(', ') || 'No address';
    return { id: t.id, ticketNo: t.ticketNo ?? t.id, name, address, pieces: t.pieces ?? 1, total: t.total ?? 0 };
  });
  if (rows.length === 0) return <Empty label="No ready tickets to deliver." />;
  return (
    <div className="flex flex-col gap-0">
      <div className="grid grid-cols-4 gap-2 px-3 py-2 bg-bff-surface-2 rounded-lg mb-1 text-xs font-bold text-bff-muted uppercase tracking-wide">
        <span>Ticket</span><span>Customer</span><span className="col-span-2">Address</span>
      </div>
      {rows.map((row) => (
        <div key={row.id} className="grid grid-cols-4 gap-2 px-3 py-2.5 text-sm border-t border-bff-border/50">
          <span className="font-mono font-bold">{row.ticketNo}</span>
          <span>{row.name}</span>
          <span className="col-span-2 text-bff-muted">{row.address} · {row.pieces} pc · ${Number(row.total).toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

/* ── report panel renderer ──────────────────────────────────────────────── */
function ReportPanel({ report, from, to }: { report: ReportDef; from: string; to: string }) {
  if (!report.live) return <ComingSoon description={report.description} />;
  switch (report.id) {
    case 'sales-summary':   return <SalesSummaryView from={from} to={to} />;
    case 'payment-journal': return <PaymentJournalView from={from} to={to} />;
    case 'open-tickets':    return <OpenTicketsView from={from} to={to} />;
    case 'void-tickets':    return <VoidTicketsView from={from} to={to} />;
    case 'customer-list':   return <CustomerListView />;
    case 'customer-history':return <CustomerHistoryView from={from} to={to} />;
    case 'by-item':         return <ByItemView from={from} to={to} />;
    case 'by-category':     return <ByCategoryView from={from} to={to} />;
    case 'job-summary':     return <JobSummaryView from={from} to={to} />;
    case 'driver-manifest': return <DriverManifestView />;
    default:                return <ComingSoon description={report.description} />;
  }
}

/* ── main page ──────────────────────────────────────────────────────────── */
export default function Reports() {
  const [activeCat, setActiveCat] = useState('');
  const [activeReport, setActiveReport] = useState<ReportDef | null>(null);

  const t = today();
  const [fromDate, setFromDate] = useState(t);
  const [toDate,   setToDate]   = useState(t);

  const handleReportClick = (report: ReportDef, defaultCat: string) => {
    setActiveReport(report);
    if (!fromDate) setFromDate(t);
    if (!toDate)   setToDate(t);
  };

  const presets: [string, number, number][] = [
    ['Today',       0, 0],
    ['Yesterday',   1, 1],
    ['Last 7 days', 7, 0],
    ['Last 30 days',30, 0],
  ];

  return (
    <div className="flex flex-col md:flex-row h-full bg-bff-surface-2 p-3 sm:p-5 gap-3 sm:gap-5">
      {/* ── SIDEBAR ─────────────────────────────────────────────────────── */}
      <div className="w-full md:w-64 bg-white rounded-2xl border border-bff-border flex flex-col overflow-hidden shadow-sm shrink-0">
        <div className="p-4 border-b border-bff-border">
          <h2 className="font-bold text-bff-nav flex items-center gap-2">
            <span>📊</span> Reports Library
          </h2>
        </div>
        <div className="overflow-y-auto flex-1 p-2 flex flex-col gap-1 max-h-[30vh] md:max-h-none">
          {CATEGORIES.map(cat => (
            <div key={cat.name}>
              <button
                onClick={() => setActiveCat(activeCat === cat.name ? '' : cat.name)}
                className={`w-full text-left px-3 py-2.5 rounded-lg font-semibold text-sm flex justify-between items-center transition-colors ${activeCat === cat.name ? 'bg-bff-nav text-white' : 'text-bff-text hover:bg-bff-surface-2'}`}
              >
                {cat.name}
                <span className="text-xs opacity-60">{activeCat === cat.name ? '▼' : '▶'}</span>
              </button>
              {activeCat === cat.name && (
                <div className="ml-3 my-1 flex flex-col gap-0.5 border-l-2 border-bff-accent/30 pl-2">
                  {cat.reports.map(r => (
                    <button
                      key={r.id + r.label}
                      onClick={() => handleReportClick(r, cat.name)}
                      className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors flex items-center gap-2 ${
                        activeReport?.id === r.id && activeReport?.label === r.label
                          ? 'bg-bff-accent/20 text-bff-nav font-bold'
                          : 'text-bff-muted hover:text-bff-nav hover:bg-bff-accent/10'
                      }`}
                    >
                      <span>{r.icon}</span>
                      <span className="flex-1">{r.label}</span>
                      {!r.live && <span className="text-[10px] text-bff-muted bg-bff-surface-2 px-1.5 py-0.5 rounded-full border border-bff-border">Soon</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── MAIN AREA ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col gap-4 min-w-0">
        {!activeReport ? (
          <div className="flex-1 bg-white rounded-2xl border border-bff-border shadow-sm flex items-center justify-center">
            <div className="text-center p-10 max-w-md">
              <div className="text-6xl mb-4 opacity-30">📑</div>
              <h3 className="text-xl font-bold text-bff-text mb-2">Select a Report</h3>
              <p className="text-bff-muted text-sm leading-relaxed">
                Choose a category from the library on the left, then select a specific report to view the results.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Date filter bar */}
            <div className="bg-white rounded-2xl border border-bff-border shadow-sm p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0 flex-wrap">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-bff-muted text-sm font-medium">From</span>
                  <DateInput
                    value={fromDate}
                    onChange={setFromDate}
                    className="border border-bff-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-bff-muted text-sm font-medium">To</span>
                  <DateInput
                    value={toDate}
                    onChange={setToDate}
                    className="border border-bff-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent"
                  />
                </div>
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {presets.map(([label, s, e]) => (
                  <button
                    key={label}
                    onClick={() => { setFromDate(daysAgo(s)); setToDate(daysAgo(e)); }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-bff-border bg-bff-surface-2 hover:bg-bff-accent/20 hover:border-bff-accent transition-colors"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex-1 hidden sm:block" />
              <button
                onClick={() => window.print()}
                className="btn-secondary px-4 py-1.5 text-sm border border-bff-border w-full sm:w-auto mt-2 sm:mt-0"
              >
                🖨️ Print
              </button>
            </div>

            {/* Report card */}
            <div className="flex-1 bg-white rounded-2xl border border-bff-border shadow-sm flex flex-col overflow-hidden">
              <div className="px-5 py-4 border-b border-bff-border flex items-center gap-3">
                <span className="text-2xl">{activeReport.icon}</span>
                <div>
                  <h3 className="font-bold text-bff-nav text-lg">{activeReport.label}</h3>
                  <p className="text-xs text-bff-muted">{activeReport.description}</p>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <span className="text-xs text-bff-muted font-medium bg-bff-surface-2 px-2.5 py-1 rounded-full border border-bff-border">
                    {fromDate === toDate ? fromDate : `${fromDate} → ${toDate}`}
                  </span>
                  {activeReport.live && (
                    <span className="text-xs font-bold text-green-700 bg-green-50 px-2.5 py-1 rounded-full border border-green-200">
                      ● Live
                    </span>
                  )}
                </div>
              </div>
              <div className="p-5 flex-1 overflow-y-auto">
                <ReportPanel report={activeReport} from={fromDate} to={toDate} />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
