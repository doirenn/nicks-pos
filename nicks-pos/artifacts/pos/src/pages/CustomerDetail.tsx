import React from 'react';
import { useLocation } from 'wouter';
import { useGetCustomer, useListTickets } from '@workspace/api-client-react';
import { Ticket } from '@/store';
import { q } from '@/lib/queryEnabled';

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString('en-CA') : '—';

const fmtMoney = (n: number | null | undefined) =>
  n != null ? `$${Number(n).toFixed(2)}` : '$0.00';

const Field = ({ label, value, span = 1 }: { label: string; value: React.ReactNode; span?: number }) => (
  <div className={span === 2 ? 'col-span-1 sm:col-span-2' : ''}>
    <div className="text-[10px] font-bold text-bff-muted uppercase tracking-widest mb-1">{label}</div>
    <div className="text-sm font-semibold text-bff-text bg-bff-surface-2 border border-bff-border rounded-xl px-3 py-2 min-h-[2.2rem] flex items-center">
      {value || <span className="text-bff-muted font-normal italic">—</span>}
    </div>
  </div>
);

const STATUS_PILL: Record<string, string> = {
  open:   'bg-blue-100 text-blue-700',
  ready:  'bg-green-100 text-green-700',
  closed: 'bg-gray-100 text-gray-500',
};

export default function CustomerDetail() {
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const customerId = Number(params.get('customerId') ?? 0);
  const returnTo   = params.get('from') ?? '/ticket-search';

  const { data: customer, isLoading } = useGetCustomer(customerId, {
    query: q({ enabled: !!customerId }),
  });

  const { data: tickets = [] } = useListTickets(
    { customerId },
    { query: q({ enabled: !!customerId }) }
  );

  /* ── guards ── */
  if (!customerId) { setLocation('/ticket-search'); return null; }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-bff-muted">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-bff-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          Loading customer…
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-bff-muted">
        <div className="text-5xl opacity-40">👤</div>
        <p className="font-medium">Customer not found</p>
        <button onClick={() => setLocation(returnTo)} className="btn-secondary px-5">
          ← Back
        </button>
      </div>
    );
  }

  const allTickets = tickets as Ticket[];
  const openTickets   = allTickets.filter(t => t.status === 'open');
  const readyTickets  = allTickets.filter(t => t.status === 'ready');
  const closedTickets = allTickets.filter(t => t.status === 'closed');
  const unpickedTotal = [...openTickets, ...readyTickets].reduce((s, t) => s + Number(t.total), 0);

  const fullAddress = [customer.address, customer.city, customer.province, customer.postalCode]
    .filter(Boolean).join(', ') || null;

  return (
    <div className="flex flex-col h-full bg-bff-surface-2 overflow-hidden">

      {/* ── HEADER ── */}
      <div className="bg-white border-b border-bff-border px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between shrink-0 gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLocation(returnTo)}
            className="btn-secondary px-3 py-1.5 text-sm border border-bff-border shrink-0"
          >
            ← Back
          </button>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-bff-text flex items-center gap-2 flex-wrap">
              <span className="truncate">👤 {customer.firstName} {customer.lastName}</span>
              {customer.ranking && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700 border border-yellow-300 shrink-0">
                  ★ {customer.ranking}
                </span>
              )}
            </h2>
            <p className="text-xs text-bff-muted mt-0.5 truncate">
              Acct #{customer.acctNo} · ID {customer.id} · {customer.type}
            </p>
          </div>
        </div>
        <div className="flex gap-3 shrink-0 w-full sm:w-auto">
          <button
            onClick={() => setLocation(`/pos?customerId=${customer.id}`)}
            className="btn-primary px-5 text-sm w-full sm:w-auto"
          >
            Open in POS →
          </button>
        </div>
      </div>

      {/* ── BODY ── */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col lg:flex-row gap-6 min-h-0">

        {/* LEFT — customer details */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">

          {/* Contact info */}
          <div className="bg-white rounded-2xl border border-bff-border p-4 sm:p-5 shadow-sm">
            <div className="text-xs font-bold text-bff-muted uppercase tracking-widest mb-4">Contact Information</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="First Name"  value={customer.firstName} />
              <Field label="Last Name"   value={customer.lastName} />
              <Field label="Phone"       value={customer.phone} />
              <Field label="Email"       value={customer.email} />
              <Field label="Address"     value={fullAddress} span={2} />
              <Field label="City"        value={customer.city} />
              <Field label="Province"    value={customer.province} />
              <Field label="Postal Code" value={customer.postalCode} />
              <Field label="Country"     value="Canada" />
            </div>
          </div>

          {/* Account info */}
          <div className="bg-white rounded-2xl border border-bff-border p-4 sm:p-5 shadow-sm">
            <div className="text-xs font-bold text-bff-muted uppercase tracking-widest mb-4">Account Information</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <Field label="Account No"    value={customer.acctNo} />
              <Field label="Member ID"     value={customer.id} />
              <Field label="Customer Type" value={customer.type} />
              <Field label="Ranking"       value={customer.ranking ?? 'None'} />
              <Field label="Initiated"     value={fmtDate(customer.initiated)} />
              <Field label="Last Visit"    value={fmtDate(customer.lastVisit)} />
            </div>

            {/* Store credit + revenue highlight row */}
            <div className="flex flex-col sm:flex-row gap-3 mt-4">
              <div className="flex-1 bg-green-50 border border-green-200 rounded-xl px-4 py-3 flex items-center justify-between">
                <span className="text-sm font-bold text-green-700">Store Credit</span>
                <span className="text-xl font-black font-mono text-green-700">
                  {fmtMoney(customer.storeCredit)}
                </span>
              </div>
              <div className="flex-1 bg-bff-surface-2 border border-bff-border rounded-xl px-4 py-3 flex items-center justify-between">
                <span className="text-sm font-bold text-bff-muted">Lifetime Revenue</span>
                <span className="text-xl font-black font-mono text-bff-text">
                  {fmtMoney(customer.revenue)}
                </span>
              </div>
              {unpickedTotal > 0 && (
                <div className="flex-1 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-blue-700">Unpicked Up</span>
                  <span className="text-xl font-black font-mono text-blue-700">
                    {fmtMoney(unpickedTotal)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Internal memo */}
          {customer.memo && (
            <div className="bg-yellow-50 border border-yellow-300 rounded-2xl p-4 shadow-sm">
              <div className="text-xs font-bold text-yellow-700 uppercase tracking-widest mb-2">📝 Internal Memo</div>
              <p className="text-sm text-yellow-900 font-medium leading-relaxed whitespace-pre-wrap">{customer.memo}</p>
            </div>
          )}
        </div>

        {/* RIGHT — ticket history */}
        <div className="w-full lg:w-96 shrink-0 flex flex-col gap-4">

          {/* Summary pills */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Open',   count: openTickets.length,   color: 'bg-blue-100 text-blue-700 border-blue-200' },
              { label: 'Ready',  count: readyTickets.length,  color: 'bg-green-100 text-green-700 border-green-200' },
              { label: 'Closed', count: closedTickets.length, color: 'bg-gray-100 text-gray-600 border-gray-200' },
            ].map(({ label, count, color }) => (
              <div key={label} className={`rounded-xl border px-3 py-2.5 text-center ${color}`}>
                <div className="text-2xl font-black font-mono">{count}</div>
                <div className="text-xs font-bold uppercase tracking-wide">{label}</div>
              </div>
            ))}
          </div>

          {/* Ticket list */}
          <div className="bg-white rounded-2xl border border-bff-border overflow-hidden shadow-sm flex-1 flex flex-col min-h-0">
            <div className="px-4 py-3 bg-bff-surface-2 border-b border-bff-border flex items-center justify-between shrink-0">
              <span className="font-bold text-xs text-bff-muted uppercase tracking-widest">All Tickets</span>
              <span className="text-xs font-bold text-bff-accent">{allTickets.length} total</span>
            </div>
            <div className="overflow-x-auto flex-1">
              {allTickets.length === 0 ? (
                <div className="px-4 py-10 text-center text-bff-muted">
                  <div className="text-3xl mb-2 opacity-40">🎫</div>
                  <p className="text-sm font-medium">No tickets on file</p>
                </div>
              ) : (
                <table className="w-full text-sm min-w-[300px]">
                  <thead>
                    <tr className="bg-bff-surface-2 border-b border-bff-border text-[10px] text-bff-muted font-bold uppercase tracking-wide">
                      <th className="px-3 py-2 text-left">Ticket</th>
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-left">Status</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allTickets
                      .slice()
                      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                      .map(t => (
                        <tr
                          key={t.id}
                          className="border-b border-bff-border hover:bg-bff-surface-2 cursor-pointer transition-colors"
                          onClick={() => setLocation(`/edit-ticket?ticketId=${t.id}&from=/customer-detail?customerId=${customer.id}%26from=${encodeURIComponent(returnTo)}`)}
                        >
                          <td className="px-3 py-2.5 font-mono font-bold text-bff-text text-xs">{t.ticketNo}</td>
                          <td className="px-3 py-2.5 text-bff-muted text-xs">{fmtDate(t.createdAt)}</td>
                          <td className="px-3 py-2.5">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_PILL[t.status] ?? 'bg-gray-100 text-gray-500'}`}>
                              {t.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-bff-text">${Number(t.total).toFixed(2)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
