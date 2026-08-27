import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useGetTicket, useUpdateTicket, getGetTicketQueryKey, getListTicketsQueryKey, type TicketUpdateStatus } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { TouchInput } from '@/components/TouchInput';
import { TouchTextarea } from '@/components/TouchTextarea';
import { DateInput } from '@/components/DateInput';

const SVC_COLORS: Record<string, string> = {
  R: 'bg-orange-500', A: 'bg-blue-500', S: 'bg-green-600', D: 'bg-yellow-600',
};

export default function EditTicket() {
  const [, setLocation] = useLocation();
  const qc = useQueryClient();

  const params = new URLSearchParams(window.location.search);
  const ticketId = Number(params.get('ticketId') ?? 0);
  const returnTo  = params.get('from') ?? '/ticket-search';

  const { data: ticket, isLoading } = useGetTicket(ticketId);
  const update = useUpdateTicket();

  const [form, setForm] = useState({
    status: 'open',
    readyDate: '',
    pieces: 1,
    rackNo: '',
    discount: '',
    notes: '',
    technician: 'Sam',
    location_: "Nick's",
  });
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!ticket) return;
    const parts = (ticket.technicianLocation ?? '').split(' @ ');
    setForm({
      status: ticket.status ?? 'open',
      readyDate: ticket.readyDate ?? '',
      pieces: ticket.pieces ?? 1,
      rackNo: ticket.rackNo ?? '',
      discount: ticket.discount ? String(Number(ticket.discount).toFixed(2)) : '',
      notes: ticket.notes ?? '',
      technician: parts[0] || 'Sam',
      location_: parts[1] || "Nick's",
    });
  }, [ticket?.id]);

  const handleSave = () => {
    setSaveError('');
    const discountAmt = parseFloat(form.discount || '0') || 0;
    update.mutate(
      {
        id: ticketId,
        data: {
          status: form.status as TicketUpdateStatus,
          readyDate: form.readyDate || undefined,
          pieces: form.pieces,
          rackNo: form.rackNo || undefined,
          discount: discountAmt,
          notes: form.notes,
          technicianLocation: `${form.technician} @ ${form.location_}`,
        },
      },
      {
        onSuccess: (updated) => {
          qc.setQueryData(getGetTicketQueryKey(ticketId), updated);
          qc.invalidateQueries({ queryKey: getListTicketsQueryKey() });
          setSaved(true);
          setTimeout(() => setLocation(returnTo), 800);
        },
        onError: () => setSaveError('Failed to save changes. Please try again.'),
      }
    );
  };

  /* ── guards ── */
  if (!ticketId) { setLocation('/ticket-search'); return null; }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-bff-muted">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-bff-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          Loading ticket…
        </div>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-bff-muted">
        <div className="text-4xl">🎫</div>
        <p className="font-medium">Ticket not found</p>
        <button onClick={() => setLocation('/ticket-search')} className="btn-secondary px-5">Back to Search</button>
      </div>
    );
  }

  /* ── calculations ── */
  const subtotal    = (ticket.items ?? []).reduce((s: number, i: any) => s + Number(i.price ?? 0), 0);
  const discountAmt = Math.min(parseFloat(form.discount || '0') || 0, subtotal);
  const tax         = (subtotal - discountAmt) * 0.13;
  const total       = subtotal - discountAmt + tax;

  return (
    <div className="flex flex-col h-full bg-bff-surface-2 overflow-hidden">

      {/* ── HEADER ── */}
      <div className="bg-white border-b border-bff-border px-4 md:px-6 py-4 flex flex-col md:flex-row items-stretch md:items-center justify-between shrink-0 gap-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <button
            onClick={() => setLocation(returnTo)}
            className="btn-secondary px-3 py-1.5 text-sm border border-bff-border shrink-0"
          >
            ← Back
          </button>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-bff-text flex items-center gap-2 flex-wrap">
              ✏️ <span className="truncate">Edit Ticket</span> — <span className="font-mono text-bff-accent shrink-0">{ticket.ticketNo}</span>
            </h2>
            <p className="text-xs text-bff-muted mt-0.5 truncate">
              {ticket.customer
                ? `${ticket.customer.firstName} ${ticket.customer.lastName} · `
                : ''}
              Dropped {new Date(ticket.createdAt).toLocaleDateString('en-CA')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          {saved && (
            <span className="text-green-600 font-semibold text-sm flex items-center gap-1 shrink-0">
              ✓ Saved
            </span>
          )}
          <div className="flex gap-2 flex-1 md:flex-none">
            <button onClick={() => setLocation(returnTo)} className="btn-secondary px-5 border border-bff-border flex-1 md:flex-none">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={update.isPending || saved}
              className="btn-primary px-6 disabled:opacity-50 flex-1 md:flex-none"
            >
              {update.isPending ? 'Saving…' : saved ? '✓ Saved' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>

      {/* ── SAVE ERROR BANNER ── */}
      {saveError && (
        <div
          role="alert"
          className="mx-4 md:mx-6 mt-3 shrink-0 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 flex items-center gap-2"
        >
          <span className="shrink-0">✕</span>
          <span className="flex-1">{saveError}</span>
          <button
            onClick={() => setSaveError('')}
            className="ml-auto text-red-400 hover:text-red-600 font-bold shrink-0"
            aria-label="Dismiss error"
          >×</button>
        </div>
      )}

      {/* ── BODY ── */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 flex flex-col lg:flex-row gap-6 min-h-0">

        {/* LEFT column — editable fields */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">

          {/* Status */}
          <div className="bg-white rounded-2xl border border-bff-border p-4 md:p-5 shadow-sm">
            <div className="text-xs font-bold text-bff-muted uppercase tracking-widest mb-3">Ticket Status</div>
            <div className="flex flex-col sm:flex-row gap-2">
              {(['open', 'ready', 'closed'] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setForm(f => ({ ...f, status: s }))}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-sm capitalize transition-all border-2
                    ${form.status === s
                      ? s === 'open'   ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : s === 'ready'  ? 'border-green-500 bg-green-50 text-green-700'
                      :                  'border-gray-400 bg-gray-50 text-gray-600'
                      : 'border-bff-border bg-white text-bff-muted hover:border-bff-accent'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Date / Pieces / Rack */}
          <div className="bg-white rounded-2xl border border-bff-border p-4 md:p-5 shadow-sm">
            <div className="text-xs font-bold text-bff-muted uppercase tracking-widest mb-4">Ticket Details</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-bff-text mb-1.5">Ready Date</label>
                <DateInput
                  value={form.readyDate}
                  onChange={v => setForm(f => ({ ...f, readyDate: v }))}
                  className="w-full rounded-xl border border-bff-border px-4 py-2.5 outline-none bg-white focus:border-bff-accent"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-bff-text mb-1.5">Pieces</label>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setForm(f => ({ ...f, pieces: Math.max(1, f.pieces - 1) }))}
                    className="w-10 h-10 rounded-xl bg-bff-surface-2 border border-bff-border text-lg font-bold hover:bg-red-50 hover:border-red-300 hover:text-red-600"
                  >−</button>
                  <span className="flex-1 text-center font-bold text-2xl font-mono">{form.pieces}</span>
                  <button
                    onClick={() => setForm(f => ({ ...f, pieces: f.pieces + 1 }))}
                    className="w-10 h-10 rounded-xl bg-bff-surface-2 border border-bff-border text-lg font-bold hover:bg-green-50 hover:border-green-300 hover:text-green-600"
                  >+</button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-bff-text mb-1.5">Rack No</label>
                <TouchInput
                  type="text"
                  value={form.rackNo}
                  onChange={e => setForm(f => ({ ...f, rackNo: e.target.value }))}
                  label="Rack No"
                  placeholder="e.g. A-12"
                  className="w-full rounded-xl border border-bff-border px-4 py-2.5 outline-none bg-white focus:border-bff-accent"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-bff-text mb-1.5">Discount ($)</label>
                <TouchInput
                  type="number"
                  value={form.discount}
                  onChange={e => setForm(f => ({ ...f, discount: e.target.value }))}
                  label="Discount"
                  placeholder="0.00"
                  className="w-full rounded-xl border border-bff-border px-4 py-2.5 outline-none bg-white focus:border-bff-accent font-mono"
                />
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-sm font-semibold text-bff-text mb-1.5">Notes</label>
              <TouchTextarea
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                rows={3}
                placeholder="Internal notes…"
                label="Notes"
                className="w-full rounded-xl border border-bff-border px-4 py-3 outline-none bg-white focus:border-bff-accent resize-none text-sm"
              />
            </div>
          </div>

          {/* Assignment */}
          <div className="bg-white rounded-2xl border border-bff-border p-4 md:p-5 shadow-sm">
            <div className="text-xs font-bold text-bff-muted uppercase tracking-widest mb-3">Assignment</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-bff-text mb-2">Technician</label>
                <div className="flex gap-2">
                  {['Sam', 'Kamal'].map(t => (
                    <button
                      key={t}
                      onClick={() => setForm(f => ({ ...f, technician: t }))}
                      className={`flex-1 py-2 rounded-xl font-bold text-sm border-2 transition-all
                        ${form.technician === t
                          ? 'border-bff-accent bg-bff-accent text-white'
                          : 'border-bff-border bg-white text-bff-muted hover:border-bff-accent'}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-bff-text mb-2">Location</label>
                <div className="flex gap-2">
                  {["Nick's", 'Novelty'].map(l => (
                    <button
                      key={l}
                      onClick={() => setForm(f => ({ ...f, location_: l }))}
                      className={`flex-1 py-2 rounded-xl font-bold text-sm border-2 transition-all
                        ${form.location_ === l
                          ? 'border-bff-nav bg-bff-nav text-white'
                          : 'border-bff-border bg-white text-bff-muted hover:border-bff-nav'}`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT column — items + financials */}
        <div className="w-full lg:w-72 shrink-0 flex flex-col gap-4">

          {/* Items (read-only) */}
          <div className="bg-white rounded-2xl border border-bff-border overflow-hidden shadow-sm">
            <div className="px-4 py-3 bg-bff-surface-2 border-b border-bff-border flex items-center justify-between">
              <span className="font-bold text-xs text-bff-muted uppercase tracking-widest">Items</span>
              <span className="text-xs font-bold text-bff-accent">{(ticket.items ?? []).length} items</span>
            </div>
            <div className="divide-y divide-bff-border max-h-64 overflow-y-auto">
              {(ticket.items ?? []).length === 0 ? (
                <div className="px-4 py-6 text-center text-bff-muted italic text-sm">No items on this ticket</div>
              ) : (ticket.items ?? []).map((item: any, i: number) => (
                <div key={i} className="px-4 py-3 flex items-start gap-3">
                  <span className={`shrink-0 w-7 h-7 rounded-lg text-white text-xs font-black flex items-center justify-center ${SVC_COLORS[item.serviceCode] ?? 'bg-gray-500'}`}>
                    {item.serviceCode}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-bff-text leading-snug truncate">{item.description}</div>
                    <div className="text-[10px] text-bff-muted">{[item.color, item.material].filter(Boolean).join(' · ')}</div>
                  </div>
                  <span className="font-mono text-sm font-bold shrink-0">${Number(item.price).toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Financial summary */}
          <div className="bg-white rounded-2xl border border-bff-border p-4 shadow-sm">
            <div className="text-xs font-bold text-bff-muted uppercase tracking-widest mb-3">Financial Summary</div>
            <div className="flex flex-col gap-1.5">
              {[
                { label: 'Subtotal',   val: `$${subtotal.toFixed(2)}`,    bold: false },
                { label: 'Discount',   val: discountAmt > 0 ? `−$${discountAmt.toFixed(2)}` : '$0.00', bold: false, green: discountAmt > 0 },
                { label: 'Tax (13%)', val: `$${tax.toFixed(2)}`,          bold: false },
                { label: 'Total',      val: `$${total.toFixed(2)}`,       bold: true  },
              ].map(({ label, val, bold, green }) => (
                <div key={label} className={`flex justify-between text-sm ${bold ? 'font-bold text-bff-text border-t border-bff-border pt-2 mt-1' : green ? 'text-green-600 font-semibold' : 'text-bff-muted'}`}>
                  <span>{label}</span>
                  <span className="font-mono">{val}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Info notice */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3 text-xs text-yellow-700 font-medium">
            ℹ️ Items are set at drop-off and cannot be changed here. Contact the manager to adjust individual line items.
          </div>
        </div>
      </div>
    </div>
  );
}
