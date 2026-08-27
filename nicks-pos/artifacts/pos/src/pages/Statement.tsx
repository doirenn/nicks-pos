import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  useListCustomers,
  useListTickets,
  useGetBusinessSettings,
  useUpsertBusinessSettings,
  useCreatePayment,
  getGetBusinessSettingsQueryKey,
  getListTicketsQueryKey,
} from '@workspace/api-client-react';
import type { Customer, Ticket, BusinessSettings } from '@workspace/api-client-react';
import { BUSINESS_TIME_ZONE, currentTorontoStatementDates } from '@/lib/businessTime';
import { financeChargesByTicket, ticketsForBatchPayment } from '@/lib/receivables';

/* ── helpers ─────────────────────────────────────────────────────────────────── */
const { startDate: defaultStartDate, endDate: defaultEndDate, dueDate: defaultDueDate } = currentTorontoStatementDates();
const firstOfMonth = () => defaultStartDate;
const lastOfMonth = () => defaultEndDate;
const dueDate = () => defaultDueDate;
const fmt = (iso: string) => {
  if (!iso) return '';
  const [y, m, dd] = iso.split('-');
  return `${m}/${dd}/${y}`;
};
const dateOnlyUtc = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);

/* ── data ────────────────────────────────────────────────────────────────────── */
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
];

const SORT_BY = [
  { id: '201', label: 'Account No' },
  { id: '202', label: 'Last Name' },
  { id: '203', label: 'Customer Type / Account No' },
  { id: '204', label: 'Customer Type / Last Name' },
];

const OPTIONS_DETAIL = [
  { id: '301', label: 'Payment Details' },
  { id: '302', label: 'Ticket Details' },
  { id: '303', label: 'Charge Only' },
  { id: '304', label: 'Print Statement No.' },
  { id: '305', label: 'Job Details' },
];

const OPTIONS_SUMMARY = [
  { id: '401', label: 'Daily' },
  { id: '402', label: 'Weekly' },
  { id: '403', label: 'Monthly' },
  { id: '501', label: 'Transaction Only' },
];

const PRICE_GROUPS = ['All', 'Standard', 'Premium', 'Wholesale'];

type Tab = '1' | '2' | '3' | '4';
type SearchMode = 'account' | 'name';
type SummaryGrouping = 'daily' | 'weekly' | 'monthly' | 'transaction';

const money = (value: number | null | undefined) => `$${Number(value ?? 0).toFixed(2)}`;
const ticketDate = (value: string) => new Intl.DateTimeFormat('en-US', { timeZone: BUSINESS_TIME_ZONE }).format(new Date(value));
const customerName = (customer: Customer) => `${customer.firstName} ${customer.lastName}`;

function summaryGrouping(value: string): SummaryGrouping {
  if (value === '401') return 'daily';
  if (value === '403') return 'monthly';
  if (value === '501') return 'transaction';
  return 'weekly';
}

function groupDate(value: string, grouping: SummaryGrouping) {
  const date = new Date(value);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  if (grouping === 'daily') return dateOnlyUtc(year, month, day);
  if (grouping === 'monthly') return dateOnlyUtc(year, month, 1).slice(0, 7);
  if (grouping === 'weekly') {
    return dateOnlyUtc(year, month, day - date.getUTCDay());
  }
  return value;
}

type StatementPreviewProps = {
  tab: Tab;
  tabLabel: string;
  startDate: string;
  endDate: string;
  dueDate: string;
  messageLines: string[];
  customer: Customer | null;
  customers: Customer[];
  tickets: Ticket[];
  financeCharges?: Record<number, number>;
  options: Set<string>;
  summaryOpt: string;
  isLoading: boolean;
  businessSettings: BusinessSettings | null;
  onClose: () => void;
  onPrint: () => void;
};

function StatementPreview({
  tab, tabLabel, startDate, endDate, dueDate: statementDueDate, messageLines,
  customer, customers, tickets, financeCharges = {}, options, summaryOpt, isLoading, businessSettings,
  onClose, onPrint,
}: StatementPreviewProps) {
  const showTicketDetails = options.has('302');
  const showPaymentDetails = options.has('301');
  const grouping = summaryGrouping(summaryOpt);
  const scopedTickets = tab === '4'
    ? tickets.filter(ticket => customers.some(customer => customer.id === ticket.customerId))
    : tickets;

  const ticketTotals = (customerId: number) => tickets
    .filter(ticket => ticket.customerId === customerId)
    .reduce((totals, ticket) => {
      const extra = financeCharges[ticket.id] ?? 0;
      return {
        charges: totals.charges + Number(ticket.total) + extra,
        paid: totals.paid + Number(ticket.paid),
        balance: totals.balance + Number(ticket.balance) + extra,
        tickets: totals.tickets + 1,
      };
    }, { charges: 0, paid: 0, balance: 0, tickets: 0 });

  const customerRows = customers
    .map(item => ({ customer: item, totals: ticketTotals(item.id) }))
    .filter(row => tab !== '2' || row.totals.balance > 0);

  const summaryRows = grouping === 'transaction'
    ? scopedTickets.map(ticket => ({
        period: ticket.createdAt,
        ticketNo: ticket.ticketNo,
        charges: Number(ticket.total),
        paid: Number(ticket.paid),
        balance: Number(ticket.balance),
        tickets: 1,
      })).sort((a, b) => a.period.localeCompare(b.period))
    : Array.from(
        scopedTickets.reduce((groups, ticket) => {
          const key = groupDate(ticket.createdAt, grouping);
          const existing = groups.get(key) ?? { period: key, charges: 0, paid: 0, balance: 0, tickets: 0 };
          groups.set(key, {
            period: key,
            charges: existing.charges + Number(ticket.total),
            paid: existing.paid + Number(ticket.paid),
            balance: existing.balance + Number(ticket.balance),
            tickets: existing.tickets + 1,
          });
          return groups;
        }, new Map<string, { period: string; charges: number; paid: number; balance: number; tickets: number }>())
          .values(),
      ).sort((a, b) => a.period.localeCompare(b.period));

  const renderMessages = () => (messageLines.filter(Boolean).length > 0 ? (
    <div className="mt-6 border-t border-slate-200 pt-4">
      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Statement Message</div>
      {messageLines.filter(Boolean).map((line, index) => <p key={index} className="text-sm text-slate-700">{line}</p>)}
    </div>
  ) : null);

  const renderTotals = (totals: { charges: number; paid: number; balance: number; tickets: number }) => (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-200 pt-4">
      {[
        ['Tickets', String(totals.tickets)],
        ['Charges', money(totals.charges)],
        ['Paid', money(totals.paid)],
        ['Balance Due', money(totals.balance)],
      ].map(([label, value]) => (
        <div key={label} className="rounded-lg bg-slate-50 px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
          <div className="mt-1 font-mono text-sm font-bold text-slate-900">{value}</div>
        </div>
      ))}
    </div>
  );

  return createPortal(
    <div className="statement-preview-overlay fixed inset-0 z-[60] flex flex-col bg-slate-950/80 p-3 sm:p-6 print:static print:bg-white print:p-0">
      <div className="no-print flex flex-wrap shrink-0 items-center justify-between gap-2 rounded-t-xl bg-slate-900 px-4 py-3 text-white">
        <div>
          <div className="text-xs font-black uppercase tracking-[0.2em] text-orange-300">Statement Preview</div>
          <div className="text-sm font-semibold">{tabLabel} · {fmt(startDate)} – {fmt(endDate)}</div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={onClose} className="rounded border border-slate-600 px-3 py-2 text-xs font-bold text-slate-200 hover:border-slate-300">Close</button>
          <button onClick={onPrint} className="rounded bg-orange-500 px-3 py-2 text-xs font-bold text-white hover:bg-orange-400">🖨 Print Statement</button>
        </div>
      </div>

      <div className="statement-preview-paper min-h-0 flex-1 overflow-y-auto rounded-b-xl bg-slate-200 p-3 sm:p-8 print:overflow-visible print:rounded-none print:bg-white print:p-0">
        <article className="mx-auto min-h-full max-w-5xl bg-white px-6 py-8 text-slate-900 shadow-xl sm:px-10 print:max-w-none print:shadow-none">
          <header className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-5">
            <div>
              <div className="text-2xl font-black tracking-tight">STATEMENT</div>
              <div className="mt-1 text-sm font-semibold text-slate-500">Billing period: {fmt(startDate)} – {fmt(endDate)}</div>
              <div className="text-sm text-slate-500">Due date: {fmt(statementDueDate)}</div>
            </div>
            <div className="text-right text-xs text-slate-500">
              {businessSettings?.businessName && (
                <div className="font-bold text-slate-900">{businessSettings.businessName}</div>
              )}
              {businessSettings?.streetAddress && (
                <div>{businessSettings.streetAddress}</div>
              )}
              {(businessSettings?.city || businessSettings?.province || businessSettings?.postalCode) && (
                <div>
                  {[businessSettings.city, businessSettings.province, businessSettings.postalCode]
                    .filter(Boolean).join(', ')}
                </div>
              )}
              {businessSettings?.phone && <div>{businessSettings.phone}</div>}
              {!businessSettings?.businessName && (
                <div className="font-bold text-slate-900">Customer Billing</div>
              )}
              <div>Printed {new Date().toLocaleDateString('en-US')}</div>
            </div>
          </header>

          {isLoading ? (
            <div className="flex min-h-64 items-center justify-center text-sm font-semibold text-slate-500">Loading live statement data…</div>
          ) : tab === '1' ? (
            customer ? (
              <div className="pt-6">
                <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-lg font-bold">{customerName(customer)}</div>
                    <div className="text-sm text-slate-500">Account #{customer.acctNo} · {customer.type}</div>
                    <div className="mt-1 text-sm text-slate-500">
                      {[customer.address, customer.city, customer.province, customer.postalCode].filter(Boolean).join(', ') || 'No address on file'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 px-4 py-3 text-right">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Amount Due</div>
                    <div className="text-xl font-black text-orange-600">{money(ticketTotals(customer.id).balance)}</div>
                  </div>
                </div>
                {tickets.filter(ticket => ticket.customerId === customer.id).length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">No tickets were found in this billing period.</div>
                ) : (
                  <>
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Ticket / Charge History</div>
                    <div className="overflow-hidden rounded-lg border border-slate-200">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-500">
                          <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Ticket</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 text-right">Charge</th>{showPaymentDetails && <th className="px-3 py-2 text-right">Paid</th>}<th className="px-3 py-2 text-right">Balance</th></tr>
                        </thead>
                        <tbody>
                          {tickets.filter(ticket => ticket.customerId === customer.id).map(ticket => (
                            <React.Fragment key={ticket.id}>
                              <tr className="border-t border-slate-200">
                                <td className="px-3 py-2">{ticketDate(ticket.createdAt)}</td>
                                <td className="px-3 py-2 font-mono font-semibold">#{ticket.ticketNo}</td>
                                <td className="px-3 py-2 capitalize text-slate-500">{ticket.status}</td>
                                <td className="px-3 py-2 text-right font-mono">{money(ticket.total)}</td>
                                {showPaymentDetails && <td className="px-3 py-2 text-right font-mono">{money(ticket.paid)}</td>}
                                <td className="px-3 py-2 text-right font-mono font-bold">{money(ticket.balance)}</td>
                              </tr>
                              {showTicketDetails && ticket.items?.map(item => (
                                <tr key={item.id} className="border-t border-dashed border-slate-100 bg-slate-50 text-xs text-slate-500">
                                  <td></td><td colSpan={2} className="px-3 py-1.5">{item.description || item.serviceCode}</td><td className="px-3 py-1.5 text-right font-mono">{money(item.price)}</td>{showPaymentDetails && <td></td>}<td></td>
                                </tr>
                              ))}
                            </React.Fragment>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-5">{renderTotals(ticketTotals(customer.id))}</div>
                  </>
                )}
                {renderMessages()}
              </div>
            ) : (
              <div className="flex min-h-64 items-center justify-center text-sm font-semibold text-slate-500">Select a customer before opening an individual statement.</div>
            )
          ) : tab === '4' ? (
            <div className="pt-6">
              <div className="mb-5">
                <div className="text-lg font-bold">Activity Summary</div>
                <div className="text-sm text-slate-500">{grouping === 'transaction' ? 'Transaction detail' : `${grouping[0].toUpperCase()}${grouping.slice(1)} totals`} for the billing period</div>
              </div>
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-3 py-2">{grouping === 'transaction' ? 'Date' : 'Period'}</th>{grouping === 'transaction' && <th className="px-3 py-2">Ticket</th>}<th className="px-3 py-2 text-right">Tickets</th><th className="px-3 py-2 text-right">Charges</th><th className="px-3 py-2 text-right">Paid</th><th className="px-3 py-2 text-right">Balance</th></tr></thead>
                  <tbody>{summaryRows.map(row => {
                    const ticketNo = 'ticketNo' in row && typeof row.ticketNo === 'string' ? row.ticketNo : '';
                    return <tr key={`${row.period}-${ticketNo ?? ''}`} className="border-t border-slate-200"><td className="px-3 py-2">{grouping === 'transaction' ? ticketDate(row.period) : row.period}</td>{grouping === 'transaction' && <td className="px-3 py-2 font-mono">#{ticketNo}</td>}<td className="px-3 py-2 text-right font-mono">{row.tickets}</td><td className="px-3 py-2 text-right font-mono">{money(row.charges)}</td><td className="px-3 py-2 text-right font-mono">{money(row.paid)}</td><td className="px-3 py-2 text-right font-mono font-bold">{money(row.balance)}</td></tr>;
                  })}</tbody>
                </table>
              </div>
              <div className="mt-5">{renderTotals(summaryRows.reduce((totals, row) => ({ charges: totals.charges + row.charges, paid: totals.paid + row.paid, balance: totals.balance + row.balance, tickets: totals.tickets + row.tickets }), { charges: 0, paid: 0, balance: 0, tickets: 0 }))}</div>
              {renderMessages()}
            </div>
          ) : (
            <div className="pt-6">
              <div className="mb-5">
                <div className="text-lg font-bold">{tab === '2' ? 'Balance Due' : 'Customer Statements'}</div>
                <div className="text-sm text-slate-500">{tab === '2' ? 'Customers with an outstanding balance in this billing period' : 'Customer balances and charges in this billing period'}</div>
              </div>
              {customerRows.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">{tab === '2' ? 'No customers have an outstanding balance.' : 'No customer activity was found in this billing period.'}</div>
              ) : (
                <>
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-100 text-left text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-3 py-2">Customer</th><th className="px-3 py-2">Account</th><th className="px-3 py-2 text-right">Tickets</th><th className="px-3 py-2 text-right">Charges</th><th className="px-3 py-2 text-right">Paid</th><th className="px-3 py-2 text-right">Balance Due</th></tr></thead>
                      <tbody>{customerRows.map(row => <tr key={row.customer.id} className="border-t border-slate-200"><td className="px-3 py-2 font-semibold">{customerName(row.customer)}</td><td className="px-3 py-2 font-mono text-slate-500">#{row.customer.acctNo}</td><td className="px-3 py-2 text-right font-mono">{row.totals.tickets}</td><td className="px-3 py-2 text-right font-mono">{money(row.totals.charges)}</td><td className="px-3 py-2 text-right font-mono">{money(row.totals.paid)}</td><td className="px-3 py-2 text-right font-mono font-bold text-orange-600">{money(row.totals.balance)}</td></tr>)}</tbody>
                    </table>
                  </div>
                  <div className="mt-5">{renderTotals(customerRows.reduce((totals, row) => ({ charges: totals.charges + row.totals.charges, paid: totals.paid + row.totals.paid, balance: totals.balance + row.totals.balance, tickets: totals.tickets + row.totals.tickets }), { charges: 0, paid: 0, balance: 0, tickets: 0 }))}</div>
                </>
              )}
              {renderMessages()}
            </div>
          )}
        </article>
      </div>
    </div>
    ,
    document.body,
  );
}

/* ── sub-components ──────────────────────────────────────────────────────────── */

/** Dark numbered row button used throughout — matches reference's item tiles */
function ItemRow({
  id, label, active, onClick,
}: { id: string; label: string; active?: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-0 w-full rounded overflow-hidden border transition-all text-left
        ${active
          ? 'border-orange-500 bg-slate-800 text-white'
          : 'border-slate-600 bg-slate-700 text-slate-200 hover:border-slate-400'}`}
    >
      <span className={`shrink-0 px-2 py-2 text-[11px] font-black font-mono min-w-[2.5rem] text-center
        ${active ? 'bg-orange-500 text-white' : 'bg-slate-600 text-slate-300'}`}>
        {id}
      </span>
      <span className="px-3 py-2 text-xs font-semibold leading-tight">{label}</span>
    </button>
  );
}

/** Toggle checkbox row (for options that are multi-select) */
function OptionRow({
  id, label, checked, onClick,
}: { id: string; label: string; checked: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-0 w-full rounded overflow-hidden border transition-all text-left
        ${checked
          ? 'border-slate-400 bg-slate-800 text-white'
          : 'border-slate-600 bg-slate-700 text-slate-300 hover:border-slate-400'}`}
    >
      <span className={`shrink-0 px-2 py-2 text-[11px] font-black font-mono min-w-[2.5rem] text-center
        ${checked ? 'bg-slate-900 text-slate-300' : 'bg-slate-600 text-slate-400'}`}>
        {id}
      </span>
      <span className="flex-1 px-3 py-2 text-xs font-semibold">{label}</span>
      <span className={`shrink-0 mr-2 w-4 h-4 rounded border-2 flex items-center justify-center text-[9px] font-black
        ${checked ? 'border-orange-400 bg-orange-500 text-white' : 'border-slate-500 bg-slate-600'}`}>
        {checked ? '✓' : ''}
      </span>
    </button>
  );
}

/** Green-tinted section panel matching reference's section boxes */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-[10px] font-black text-emerald-300 uppercase tracking-widest px-1">{title}</div>
      <div className="bg-emerald-950/40 border border-emerald-800/50 rounded-lg p-2.5 flex flex-col gap-1.5">
        {children}
      </div>
    </div>
  );
}

/** Labeled date field — matches reference's "Start : MM/DD/YYYY" layout */
function DateRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-bold text-slate-300 w-16 text-right shrink-0">{label} :</span>
      <input
        type="date"
        value={value}
        onChange={e => onChange(e.target.value)}
        className="flex-1 rounded border border-slate-500 bg-slate-800 text-white px-2 py-1.5 text-xs font-mono outline-none focus:border-orange-400"
      />
    </div>
  );
}

/* ── main page ───────────────────────────────────────────────────────────────── */
export default function Statement() {
  const { data: customersData = [] } = useListCustomers();
  const customers = customersData as Customer[];

  const queryClient = useQueryClient();

  // Business settings
  const { data: businessSettingsData } = useGetBusinessSettings();
  const businessSettings = businessSettingsData as BusinessSettings | null ?? null;
  const upsertSettingsMutation = useUpsertBusinessSettings();

  // Address dialog form state (controlled, loads from server on open)
  const [addrBusinessName,  setAddrBusinessName]  = useState('');
  const [addrStreet,        setAddrStreet]        = useState('');
  const [addrCity,          setAddrCity]          = useState('');
  const [addrProvince,      setAddrProvince]      = useState('');
  const [addrPostalCode,    setAddrPostalCode]    = useState('');
  const [addrPhone,         setAddrPhone]         = useState('');
  const [addrSaveError,     setAddrSaveError]     = useState<string | null>(null);

  const [tab,           setTab]          = useState<Tab>('1');
  const [startDate,     setStartDate]    = useState(firstOfMonth());
  const [endDate,       setEndDate]      = useState(lastOfMonth());
  const [dDate,         setDDate]        = useState(dueDate());
  const [customerType,  setCustomerType] = useState('101');
  const [sortBy,        setSortBy]       = useState('201');
  const [priceGroup,    setPriceGroup]   = useState('All');
  const [fromAcc,       setFromAcc]      = useState('');
  const [toAcc,         setToAcc]        = useState('');
  const [options,       setOptions]      = useState<Set<string>>(new Set());
  const [summaryOpt,    setSummaryOpt]   = useState('402');
  const [searchMode,    setSearchMode]   = useState<SearchMode>('account');
  const [search,        setSearch]       = useState('');
  const [selectedCust,  setSelectedCust] = useState<Customer | null>(null);
  const [msgLine1,      setMsgLine1]     = useState('');
  const [msgLine2,      setMsgLine2]     = useState('');
  const [addressOpen,        setAddressOpen]        = useState(false);
  const [previewOpen,        setPreviewOpen]        = useState(false);
  const [arDialog, setArDialog] = useState<'finance' | 'batch' | null>(null);
  const [arNotice, setArNotice] = useState<string | null>(null);
  const [financeCharges, setFinanceCharges] = useState<Record<number, number>>({});
  const createPayment = useCreatePayment();

  useEffect(() => {
    document.body.classList.toggle('printing-statement', previewOpen);
    return () => document.body.classList.remove('printing-statement');
  }, [previewOpen]);

  const ticketParams = tab === '1'
    ? { customerId: selectedCust?.id, dateFrom: startDate, dateTo: endDate }
    : { dateFrom: startDate, dateTo: endDate };
  const { data: previewTicketsData = [], isFetching: isFetchingTickets } = useListTickets(ticketParams);
  const previewTickets = previewTicketsData as Ticket[];

  const toggleOption = (id: string) => {
    setOptions(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const filteredCustomers = customers.filter(c => {
    if (!search) return true;
    const q = search.toLowerCase();
    if (searchMode === 'account') return String(c.acctNo ?? '').toLowerCase().includes(q);
    return `${c.firstName} ${c.lastName} ${c.phone ?? ''}`.toLowerCase().includes(q);
  });

  const previewCustomers = [...customers]
    .filter(c => customerType === '101' || c.type.toLowerCase() === (CUSTOMER_TYPES.find(type => type.id === customerType)?.label ?? '').toLowerCase())
    .filter(c => !fromAcc || c.acctNo >= fromAcc)
    .filter(c => !toAcc || c.acctNo <= toAcc)
    .sort((a, b) => {
      if (sortBy === '203') return `${a.type} ${a.acctNo}`.localeCompare(`${b.type} ${b.acctNo}`);
      if (sortBy === '204') return `${a.type} ${a.lastName} ${a.firstName}`.localeCompare(`${b.type} ${b.lastName} ${b.firstName}`);
      if (sortBy === '202') return `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`);
      return a.acctNo.localeCompare(b.acctNo, undefined, { numeric: true });
    });

  const TAB_LABELS: Record<Tab, string> = {
    '1': 'Individual', '2': 'Balance Due', '3': 'All Customers', '4': 'Summary',
  };

  return (
    <div className={`statement-page flex flex-col md:flex-row h-full bg-slate-900 overflow-hidden ${previewOpen ? 'is-preview-open' : ''}`}>

      {/* ── LEFT SIDEBAR TABS ── */}
      <div className="w-full md:w-44 bg-slate-800 border-b md:border-r border-slate-600 flex flex-row md:flex-col shrink-0 overflow-x-auto min-w-0">
        <div className="px-3 py-4 border-r md:border-r-0 md:border-b border-slate-600 shrink-0 flex items-center md:items-start">
          <span className="text-xs font-black text-orange-400 uppercase tracking-widest hidden md:inline">Statement</span>
          <span className="text-xs font-black text-orange-400 uppercase tracking-widest md:hidden">Stmt</span>
        </div>
        <div className="flex flex-row md:flex-col gap-1 p-2 flex-1 items-center md:items-stretch">
          {(['1','2','3','4'] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex items-center gap-0 rounded overflow-hidden border text-left transition-all shrink-0 md:shrink
                ${tab === t
                  ? 'border-orange-500 bg-slate-700'
                  : 'border-slate-600 bg-slate-700/50 hover:border-slate-500'}`}
            >
              <span className={`shrink-0 w-8 py-3 text-center text-xs font-black
                ${tab === t ? 'bg-orange-500 text-white' : 'bg-slate-600 text-slate-400'}`}>
                {t}
              </span>
              <span className={`px-3 text-xs font-bold leading-tight whitespace-nowrap md:whitespace-normal
                ${tab === t ? 'text-white' : 'text-slate-300'}`}>
                {TAB_LABELS[t]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* ── MAIN AREA ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top bar — wraps on very small screens */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-slate-800 border-b border-slate-600 shrink-0">
          <span className="text-orange-400 font-black text-sm uppercase tracking-widest">
            {TAB_LABELS[tab]}
          </span>
          <button
            onClick={() => {
              // Populate form with current saved settings
              setAddrBusinessName(businessSettings?.businessName ?? '');
              setAddrStreet(businessSettings?.streetAddress ?? '');
              setAddrCity(businessSettings?.city ?? '');
              setAddrProvince(businessSettings?.province ?? '');
              setAddrPostalCode(businessSettings?.postalCode ?? '');
              setAddrPhone(businessSettings?.phone ?? '');
              setAddrSaveError(null);
              setAddressOpen(true);
            }}
            className="px-3 py-1.5 bg-slate-600 border border-slate-500 rounded text-xs font-bold text-slate-200 hover:border-slate-300 hover:text-white transition-colors leading-tight text-center"
          >
            Change Statement Address
          </button>
        </div>

        {/* Content grid — scrollable */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex flex-col md:flex-row gap-4 h-full">

            {/* ── LEFT COLUMN: Billing Period + Options — full width on mobile ── */}
            <div className="w-full md:w-52 md:shrink-0 flex flex-col gap-3">
              <Section title="Billing Period">
                <DateRow label="Start"    value={startDate} onChange={setStartDate} />
                <DateRow label="End"      value={endDate}   onChange={setEndDate} />
                <DateRow label="Due Date" value={dDate}     onChange={setDDate} />
              </Section>

              <Section title="Options">
                {tab !== '4'
                  ? OPTIONS_DETAIL.map(o => (
                      <OptionRow key={o.id} id={o.id} label={o.label}
                        checked={options.has(o.id)} onClick={() => toggleOption(o.id)} />
                    ))
                  : OPTIONS_SUMMARY.map(o => (
                      <ItemRow key={o.id} id={o.id} label={o.label}
                        active={summaryOpt === o.id} onClick={() => setSummaryOpt(o.id)} />
                    ))
                }
              </Section>
            </div>

            {/* ── RIGHT PANEL: varies by tab ── */}
            {tab === '1' ? (
              /* Individual — customer search + results table */
              <div className="flex-1 flex flex-col gap-3 min-w-0">
                <Section title="Select Customer">
                  {/* Search mode toggles + input */}
                  <div className="flex gap-1.5 mb-1">
                    <input
                      type="text"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      placeholder={searchMode === 'account' ? 'Account number…' : 'Name or phone…'}
                      className="flex-1 rounded border border-slate-500 bg-slate-800 text-white px-3 py-1.5 text-xs outline-none focus:border-orange-400 placeholder-slate-500"
                    />
                    <button
                      onClick={() => setSearchMode('account')}
                      className={`px-3 py-1.5 rounded border text-xs font-bold transition-all
                        ${searchMode === 'account' ? 'border-orange-500 bg-slate-600 text-white' : 'border-slate-600 bg-slate-700 text-slate-300'}`}
                    >
                      Account<br/>Number
                    </button>
                    <button
                      onClick={() => setSearchMode('name')}
                      className={`px-3 py-1.5 rounded border text-xs font-bold transition-all leading-tight
                        ${searchMode === 'name' ? 'border-orange-500 bg-slate-600 text-white' : 'border-slate-600 bg-slate-700 text-slate-300'}`}
                    >
                      Name or<br/>Phone
                    </button>
                  </div>

                  {/* Results table */}
                  <div className="rounded border border-slate-600 overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-600 text-slate-200">
                          <th className="px-2 py-1.5 text-left font-bold">Name</th>
                          <th className="px-2 py-1.5 text-left font-bold">Acc No</th>
                          <th className="px-2 py-1.5 text-left font-bold">Type</th>
                          <th className="px-2 py-1.5 text-right font-bold">Due</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCustomers.slice(0, 12).map(c => (
                          <tr
                            key={c.id}
                            onClick={() => setSelectedCust(c)}
                            className={`border-t border-slate-700 cursor-pointer transition-colors
                              ${selectedCust?.id === c.id ? 'bg-orange-900/40 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}
                          >
                            <td className="px-2 py-1.5 font-semibold">{c.firstName} {c.lastName}</td>
                            <td className="px-2 py-1.5 font-mono">{c.acctNo}</td>
                            <td className="px-2 py-1.5 text-slate-400">{c.type}</td>
                            <td className="px-2 py-1.5 text-right font-mono text-orange-300">
                              ${Number(c.revenue ?? 0).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                        {filteredCustomers.length === 0 && (
                          <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-500 bg-slate-800">No customers found</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {selectedCust && (
                    <div className="mt-1 px-3 py-2 bg-orange-900/30 border border-orange-700/40 rounded text-xs text-orange-200 font-semibold">
                      Selected: {selectedCust.firstName} {selectedCust.lastName} — Acc #{selectedCust.acctNo}
                    </div>
                  )}
                </Section>
              </div>
            ) : (
              /* Tabs 2, 3, 4 — Customer Type + Sort By columns */
              <>
                {/* Customer Type column — full width on mobile */}
                <div className="w-full md:w-56 md:shrink-0">
                  <Section title="Customer Type">
                    {CUSTOMER_TYPES.map(ct => (
                      <ItemRow key={ct.id} id={ct.id} label={ct.label}
                        active={customerType === ct.id}
                        onClick={() => setCustomerType(ct.id)} />
                    ))}
                  </Section>
                </div>

                {/* Sort By + From/To + Price Group column */}
                <div className="flex-1 min-w-0 flex flex-col gap-3">
                  <Section title="Sort By">
                    {SORT_BY.map(s => (
                      <ItemRow key={s.id} id={s.id} label={s.label}
                        active={sortBy === s.id}
                        onClick={() => setSortBy(s.id)} />
                    ))}
                  </Section>

                  {/* From / To account range */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-300 w-10 text-right">From :</span>
                      <input
                        type="text"
                        value={fromAcc}
                        onChange={e => setFromAcc(e.target.value)}
                        placeholder="Account"
                        className="flex-1 rounded border border-slate-600 bg-slate-700 text-white px-2 py-1.5 text-xs outline-none focus:border-orange-400 placeholder-slate-500"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-300 w-10 text-right">To :</span>
                      <input
                        type="text"
                        value={toAcc}
                        onChange={e => setToAcc(e.target.value)}
                        placeholder="Account"
                        className="flex-1 rounded border border-slate-600 bg-slate-700 text-white px-2 py-1.5 text-xs outline-none focus:border-orange-400 placeholder-slate-500"
                      />
                    </div>
                  </div>

                  {/* Price Group */}
                  <div className="flex flex-col gap-1.5">
                    <div className="text-[10px] font-black text-emerald-300 uppercase tracking-widest px-1">Price Group</div>
                    <select
                      value={priceGroup}
                      onChange={e => setPriceGroup(e.target.value)}
                      className="rounded border border-slate-600 bg-slate-700 text-white px-2 py-1.5 text-xs outline-none focus:border-orange-400 cursor-pointer"
                    >
                      {PRICE_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* ── BOTTOM BAR ── Finance Charge | Auto Batch | Statement Message | View | Print */}
        <div className="shrink-0 border-t border-slate-600 bg-slate-800 flex items-stretch overflow-x-auto">

          {/* Finance Charge */}
          <button
            aria-label="Finance Charge"
            onClick={() => { setArNotice(null); setArDialog('finance'); }}
            className="flex flex-col items-center justify-center gap-1 px-4 py-3 border-r border-slate-600 hover:bg-slate-700 transition-colors min-w-[5rem]"
          >
            <span className="text-xl" aria-hidden="true">💰</span>
            <span className="text-[10px] font-bold text-slate-300 text-center leading-tight" aria-hidden="true">Finance<br/>Charge</span>
          </button>

          {/* Auto Batch Payment */}
          <button
            aria-label="Auto Batch Payment"
            onClick={() => { setArNotice(null); setArDialog('batch'); }}
            className="flex flex-col items-center justify-center gap-1 px-4 py-3 border-r border-slate-600 hover:bg-slate-700 transition-colors min-w-[5rem]"
          >
            <span className="text-xl" aria-hidden="true">🏦</span>
            <span className="text-[10px] font-bold text-slate-300 text-center leading-tight" aria-hidden="true">Auto Batch<br/>Payment</span>
          </button>

          {/* Statement Message — two inputs */}
          <div className="flex-1 flex flex-col justify-center gap-1 px-4 py-2 border-r border-slate-600">
            <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Statement Message</div>
            <input
              type="text"
              value={msgLine1}
              onChange={e => setMsgLine1(e.target.value)}
              placeholder="Line 1"
              className="w-full rounded border border-slate-600 bg-slate-700 text-white px-2 py-1 text-xs outline-none focus:border-orange-400 placeholder-slate-500"
            />
            <input
              type="text"
              value={msgLine2}
              onChange={e => setMsgLine2(e.target.value)}
              placeholder="Line 2"
              className="w-full rounded border border-slate-600 bg-slate-700 text-white px-2 py-1 text-xs outline-none focus:border-orange-400 placeholder-slate-500"
            />
          </div>

          {/* View */}
          <button
            onClick={() => setPreviewOpen(true)}
            className="flex flex-col items-center justify-center gap-1 px-5 py-3 border-r border-slate-600 hover:bg-slate-700 transition-colors min-w-[4.5rem]"
          >
            <span className="text-xl">🔍</span>
            <span className="text-[10px] font-bold text-slate-200">View</span>
          </button>

          {/* Print */}
          <button
            onClick={() => previewOpen ? window.print() : setPreviewOpen(true)}
            className="flex flex-col items-center justify-center gap-1 px-5 py-3 hover:bg-orange-700/30 transition-colors min-w-[4.5rem]"
          >
            <span className="text-xl">🖨️</span>
            <span className="text-[10px] font-bold text-orange-300">Print</span>
          </button>
        </div>
      </div>

      {previewOpen && (
        <StatementPreview
          tab={tab}
          tabLabel={TAB_LABELS[tab]}
          startDate={startDate}
          endDate={endDate}
          dueDate={dDate}
          messageLines={[msgLine1, msgLine2]}
          customer={selectedCust}
          customers={previewCustomers}
          tickets={previewTickets}
          financeCharges={financeCharges}
          options={options}
          summaryOpt={summaryOpt}
          isLoading={isFetchingTickets}
          businessSettings={businessSettings}
          onClose={() => setPreviewOpen(false)}
          onPrint={() => window.print()}
        />
      )}

      {/* ── A/R action confirmation ── */}
      {arDialog !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ar-action-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="bg-slate-800 px-5 py-3.5 flex items-center justify-between">
              <span className="text-white font-bold text-sm" id="ar-action-title">
                {arDialog === 'finance' ? 'Finance Charge' : 'Auto Batch Payment'}
              </span>
              <button
                onClick={() => setArDialog(null)}
                aria-label="Close"
                className="text-white/70 hover:text-white text-xs font-black"
              >
                ✕
              </button>
            </div>
            <div className="px-5 py-6 flex flex-col gap-4">
              {arNotice && <p className="text-sm text-emerald-700">{arNotice}</p>}
              {!arNotice && arDialog === 'finance' && (
                <p className="text-sm text-slate-700 leading-relaxed">
                  Apply a <strong>1.5%</strong> finance charge to {Object.keys(financeChargesByTicket(previewTickets)).length} overdue
                  ticket{Object.keys(financeChargesByTicket(previewTickets)).length === 1 ? '' : 's'} in this statement range.
                  The charge appears on the statement preview immediately.
                </p>
              )}
              {!arNotice && arDialog === 'batch' && (
                <p className="text-sm text-slate-700 leading-relaxed">
                  Record a check payment for each of {ticketsForBatchPayment(previewTickets).length} open-balance
                  ticket{ticketsForBatchPayment(previewTickets).length === 1 ? '' : 's'} in this statement range.
                </p>
              )}
            </div>
            <div className="px-5 pb-5 flex justify-end gap-2">
              <button
                onClick={() => setArDialog(null)}
                className="px-4 py-2 text-sm font-bold text-slate-600"
              >
                {arNotice ? 'OK' : 'Cancel'}
              </button>
              {!arNotice && (
                <button
                  onClick={() => {
                    if (arDialog === 'finance') {
                      const charges = financeChargesByTicket(previewTickets);
                      setFinanceCharges(charges);
                      setArNotice(
                        Object.keys(charges).length === 0
                          ? 'No overdue balances to charge.'
                          : `Finance charge applied to ${Object.keys(charges).length} ticket(s).`,
                      );
                      return;
                    }
                    const due = ticketsForBatchPayment(previewTickets);
                    if (due.length === 0) {
                      setArNotice('No open balances to collect.');
                      return;
                    }
                    due.forEach(ticket => {
                      createPayment.mutate({
                        ticketId: ticket.id,
                        data: {
                          amount: Number(ticket.balance),
                          type: 'Check',
                          reference: 'Auto batch',
                        },
                      });
                    });
                    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
                    setArNotice(`Recorded batch payments on ${due.length} ticket(s).`);
                  }}
                  className="btn-primary px-6 py-2"
                >
                  Apply
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Change Statement Address modal ── */}
      {addressOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm sm:max-w-md overflow-hidden max-h-[90dvh] flex flex-col">
            <div className="bg-bff-nav px-5 py-3.5 flex items-center justify-between">
              <span className="text-white font-bold text-sm">📍 Statement Address</span>
              <button
                onClick={() => {
                  if (upsertSettingsMutation.isPending) return;
                  setAddressOpen(false);
                  setAddrSaveError(null);
                }}
                className="text-white/70 hover:text-white text-xs font-black"
              >✕</button>
            </div>
            <div className="p-5 flex flex-col gap-3 overflow-y-auto flex-1">
              {addrSaveError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 font-medium">
                  ⚠️ {addrSaveError}
                </div>
              )}
              {[
                { label: 'Business Name', value: addrBusinessName, onChange: setAddrBusinessName },
                { label: 'Street Address', value: addrStreet, onChange: setAddrStreet },
                { label: 'City', value: addrCity, onChange: setAddrCity },
                { label: 'Province / State', value: addrProvince, onChange: setAddrProvince },
                { label: 'Postal Code', value: addrPostalCode, onChange: setAddrPostalCode },
                { label: 'Phone', value: addrPhone, onChange: setAddrPhone },
              ].map(f => (
                <div key={f.label}>
                  <label className="block text-xs font-bold text-bff-muted mb-1">{f.label}</label>
                  <input
                    type="text"
                    value={f.value}
                    onChange={e => f.onChange(e.target.value)}
                    disabled={upsertSettingsMutation.isPending}
                    className="w-full border border-bff-border rounded-lg px-3 py-2 text-sm outline-none focus:border-bff-accent disabled:opacity-60"
                  />
                </div>
              ))}
            </div>
            <div className="px-5 pb-5 flex gap-3 justify-end shrink-0 border-t border-bff-border pt-4">
              <button
                onClick={() => {
                  if (upsertSettingsMutation.isPending) return;
                  setAddressOpen(false);
                  setAddrSaveError(null);
                }}
                disabled={upsertSettingsMutation.isPending}
                className="btn-secondary px-6 py-2 border border-bff-border disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                disabled={upsertSettingsMutation.isPending}
                onClick={() => {
                  setAddrSaveError(null);
                  upsertSettingsMutation.mutate(
                    {
                      data: {
                        businessName: addrBusinessName,
                        streetAddress: addrStreet,
                        city: addrCity,
                        province: addrProvince,
                        postalCode: addrPostalCode,
                        phone: addrPhone,
                      },
                    },
                    {
                      onSuccess: (savedSettings) => {
                        // Immediately update the query cache so the preview reflects
                        // the saved values without requiring a page reload.
                        queryClient.setQueryData(
                          getGetBusinessSettingsQueryKey(),
                          savedSettings,
                        );
                        setAddressOpen(false);
                      },
                      onError: () => {
                        setAddrSaveError('Failed to save settings. Please try again.');
                      },
                    },
                  );
                }}
                className="btn-primary px-6 py-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {upsertSettingsMutation.isPending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
