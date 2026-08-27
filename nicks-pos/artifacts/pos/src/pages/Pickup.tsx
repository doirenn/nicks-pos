import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import {
  useListTickets, useGetTicket, useUpdateTicket,
  getListTicketsQueryKey, getGetTicketQueryKey,
} from '@workspace/api-client-react';
import type { Ticket } from '@workspace/api-client-react';
import { q } from '@/lib/queryEnabled';

/* ── helpers ─────────────────────────────────────────────────────────────── */
function fmt(s?: string | null) {
  if (!s) return 'N/A';
  const d = new Date(s.length === 10 ? s + 'T00:00:00' : s);
  return isNaN(d.getTime()) ? s : d.toLocaleString('en-CA', {
    month: '2-digit', day: '2-digit', year: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).replace(',', '');
}
function fmtShort(s?: string | null) {
  if (!s) return 'N/A';
  const d = new Date(s.length === 10 ? s + 'T00:00:00' : s);
  return isNaN(d.getTime()) ? s :
    d.toLocaleDateString('en-CA', { month: '2-digit', day: '2-digit', year: '2-digit' });
}
function nowStr() {
  return new Date().toLocaleString('en-US', {
    weekday: 'short', month: '2-digit', day: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/* ── bottom action button ────────────────────────────────────────────────── */
function ActionBtn({
  icon, label, onClick, disabled = false, accent,
}: {
  icon: React.ReactNode; label: string; onClick?: () => void;
  disabled?: boolean; accent?: 'orange' | 'green' | 'blue';
}) {
  const accentCls =
    accent === 'orange' ? 'border-orange-500/60 hover:border-orange-400 hover:bg-orange-900/30' :
    accent === 'green'  ? 'border-green-500/60  hover:border-green-400  hover:bg-green-900/30'  :
    accent === 'blue'   ? 'border-blue-500/60   hover:border-blue-400   hover:bg-blue-900/30'   :
    'border-slate-500 hover:border-slate-300 hover:bg-slate-700';
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-col items-center justify-center gap-0.5 px-3 py-2 rounded-xl
        bg-slate-800 border-2 transition-all active:scale-95
        disabled:opacity-40 disabled:cursor-not-allowed min-w-[4.5rem] ${accentCls}`}
    >
      <div className="text-2xl leading-none">{icon}</div>
      <span className="text-[9px] font-bold text-slate-300 text-center leading-tight whitespace-nowrap">{label}</span>
    </button>
  );
}

/* ── main component ──────────────────────────────────────────────────────── */
export default function Pickup() {
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const params = new URLSearchParams(window.location.search);

  const customerId   = Number(params.get('customerId') ?? 0);
  const initTicketId = Number(params.get('ticketId')   ?? 0);

  // Fetch all tickets for this customer
  const { data: rawTickets = [] } = useListTickets(
    customerId ? { customerId } : undefined,
  );
  const tickets = rawTickets as Ticket[];

  // Selected ticket in the Ticket List
  const [selectedTicketId, setSelectedTicketId] = useState<number>(initTicketId);
  useEffect(() => { if (!selectedTicketId && tickets.length) setSelectedTicketId(tickets[0].id); }, [tickets]);

  // Full detail for selected ticket
  const { data: detailTicket } = useGetTicket(selectedTicketId, {
    query: q({ enabled: !!selectedTicketId }),
  });

  const updateTicket = useUpdateTicket();

  // Show History Detail toggle
  const [showHistory, setShowHistory] = useState(false);
  // Confirm void dialog
  const [voidConfirm, setVoidConfirm] = useState(false);
  // Operation panel toggle
  const [opPanel, setOpPanel] = useState(false);

  // The displayed customer name
  const customer = detailTicket?.customer ?? tickets[0]?.customer;
  const custName = customer
    ? `${customer.lastName ?? ''}, ${customer.firstName ?? ''}`.replace(/^, |, $/, '')
    : 'Loading…';

  /* ── actions ── */
  const handlePickUp = async () => {
    if (!selectedTicketId) return;
    await updateTicket.mutateAsync({ id: selectedTicketId, data: { status: 'closed' } });
    qc.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    qc.invalidateQueries({ queryKey: getGetTicketQueryKey(selectedTicketId) });
  };

  const handleUnpickup = async () => {
    if (!selectedTicketId) return;
    await updateTicket.mutateAsync({ id: selectedTicketId, data: { status: 'ready' } });
    qc.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    qc.invalidateQueries({ queryKey: getGetTicketQueryKey(selectedTicketId) });
  };

  const handlePrint = () => window.print();

  const handleVoid = async () => {
    if (!voidConfirm) { setVoidConfirm(true); return; }
    if (!selectedTicketId) return;
    await updateTicket.mutateAsync({ id: selectedTicketId, data: { status: 'void' } });
    qc.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setVoidConfirm(false);
    setSelectedTicketId(0);
  };

  /* ── derived ── */
  const ticket   = detailTicket;
  const items    = ticket?.items ?? [];
  const subtotal = Number(ticket?.subtotal ?? 0);
  const discount = Number(ticket?.discount ?? 0);
  const tax      = Number(ticket?.tax      ?? 0);
  const total    = Number(ticket?.total    ?? 0);
  const paid     = Number(ticket?.paid     ?? 0);
  const balance  = Number(ticket?.balance  ?? 0);

  return (
    <div className="flex flex-col h-full bg-slate-700 select-none overflow-y-auto lg:overflow-hidden">

      {/* ── MAIN AREA (two panels) ── */}
      <div className="flex flex-col lg:flex-row flex-1 lg:min-h-0 gap-2 p-2 shrink-0 lg:shrink">

        {/* ── LEFT PANEL — Ticket Detail ── */}
        <div className="flex flex-col w-full lg:w-[38%] lg:min-w-0 bg-slate-600 rounded-xl overflow-hidden border border-slate-500 shrink-0 lg:shrink">

          {/* Header */}
          <div className="flex items-center gap-2 px-3 py-2 bg-slate-500 border-b border-slate-400 shrink-0">
            <span className="text-white font-black text-sm">Ticket Detail</span>
            <span className="text-slate-300 text-xs">▼</span>
          </div>

          {/* Items table */}
          <div className="overflow-x-auto bg-slate-100 lg:flex-1 lg:min-h-0">
            <table className="w-full text-xs border-collapse min-w-[300px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-400 text-slate-900">
                  {['Cat','Qty','Item','Subtotal','Picked Up'].map(h => (
                    <th key={h} className="px-2 py-1.5 text-left font-black border border-slate-300 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-400 italic">No items</td></tr>
                ) : items.map((item, i) => (
                  <tr key={item.id}
                    className={`border-b border-slate-200 ${i === 0 ? 'bg-yellow-200 text-slate-900 font-semibold' : 'bg-white text-slate-800'}`}>
                    <td className="px-2 py-1.5 border-r border-slate-200 font-bold">{item.serviceCode}</td>
                    <td className="px-2 py-1.5 border-r border-slate-200 text-center">1</td>
                    <td className="px-2 py-1.5 border-r border-slate-200 leading-snug">
                      <div className="font-semibold">{item.description}</div>
                      {item.color    && <div className="text-slate-500">{item.color}{item.material ? `, ${item.material}` : ''}</div>}
                      {item.brand    && <div className="text-slate-500">{item.brand}</div>}
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-200 font-mono text-right">{Number(item.price).toFixed(2)}</td>
                    <td className="px-2 py-1.5 text-center text-[10px] leading-tight">
                      {ticket?.status === 'closed' ? (
                        <>
                          <div className="font-bold text-blue-700">✓</div>
                          <div className="text-slate-500">{fmtShort(ticket?.closedAt)}</div>
                        </>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals + Operation */}
          <div className="shrink-0 bg-slate-600 border-t border-slate-500">
            <div className="flex gap-2 p-2">
              {/* Totals */}
              <div className="flex-1">
                {[
                  ['Subtotal',   subtotal.toFixed(2)],
                  ['Discount',   discount.toFixed(2)],
                  ['UpCharge',   '0.00'],
                  ['Env Charge', '0.00'],
                  ['Tax',        tax.toFixed(2)],
                  ['Total',      total.toFixed(2)],
                  ['Payment',    paid.toFixed(2)],
                  ['Balance',    balance.toFixed(2)],
                ].map(([label, val]) => (
                  <div key={label} className="flex items-center gap-1 mb-0.5">
                    <span className="text-slate-300 text-[11px] font-bold w-20 text-right">{label}</span>
                    <div className="flex-1 bg-white border border-slate-400 rounded px-2 text-right font-mono text-xs font-bold text-slate-800 py-0.5">
                      {val}
                    </div>
                  </div>
                ))}
              </div>
              {/* Operation button */}
              <div className="flex flex-col justify-end">
                <button
                  onClick={() => setOpPanel(v => !v)}
                  className="px-4 py-2 rounded-xl bg-slate-500 border-2 border-slate-400 text-white font-black text-sm hover:border-orange-400 transition-all"
                >
                  Operation
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT PANEL — Ticket List ── */}
        <div className="flex flex-col flex-1 min-w-0 bg-slate-600 rounded-xl overflow-hidden border border-slate-500 shrink-0 lg:shrink">

          {/* Header row */}
          <div className="flex flex-col sm:flex-row sm:items-stretch shrink-0">
            {/* Show History Detail tab */}
            <button
              onClick={() => setShowHistory(v => !v)}
              className={`px-4 py-2 text-xs font-black border-b sm:border-b-0 sm:border-r border-slate-500 transition-colors
                ${showHistory ? 'bg-teal-700 text-white' : 'bg-slate-500 text-slate-200 hover:bg-slate-400'}`}
            >
              Show<br className="hidden sm:block"/>History Detail
            </button>
            {/* Customer name */}
            <div className="flex-1 flex items-center justify-center sm:justify-end px-4 py-2 sm:py-0 bg-slate-800">
              <span className="text-white font-black text-lg tracking-wide truncate">{custName}</span>
            </div>
          </div>

          {/* Ticket List label */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-500 border-y border-slate-400 shrink-0">
            <span className="text-white font-black text-sm">Ticket List</span>
            <span className="text-slate-300 text-xs">▼</span>
          </div>

          {/* Ticket table */}
          <div className="overflow-x-auto bg-slate-100 lg:flex-1 lg:min-h-0">
            <table className="w-full text-xs border-collapse min-w-[600px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-400 text-slate-900">
                  {['Tkt No','Ready Date','Pcs','Rack No','Total','Usr','Drop Date\nModified Date'].map(h => (
                    <th key={h} className="px-2 py-1.5 text-left font-black border border-slate-300 whitespace-pre-line">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tickets.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400 italic">No tickets found</td></tr>
                ) : tickets.map((t, i) => {
                  const isSelected = t.id === selectedTicketId;
                  const isPicked   = t.status === 'closed' || t.status === 'picked_up';
                  const isReady    = t.status === 'ready';
                  const usr        = (t.technicianLocation ?? '').split('@')[0]?.trim().slice(0,3) || '—';
                  return (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedTicketId(t.id)}
                      className={`border-b border-slate-200 cursor-pointer transition-colors
                        ${isSelected
                          ? 'bg-yellow-200 text-slate-900 font-semibold'
                          : i % 2 === 0 ? 'bg-white hover:bg-yellow-50 text-slate-800'
                                        : 'bg-slate-50 hover:bg-yellow-50 text-slate-800'}`}
                    >
                      {/* Tkt No */}
                      <td className="px-2 py-1.5 border-r border-slate-200 font-mono font-bold text-blue-700">
                        {t.ticketNo}
                      </td>
                      {/* Ready Date + status */}
                      <td className="px-2 py-1.5 border-r border-slate-200 leading-tight">
                        <div>{t.readyDate ? fmtShort(t.readyDate) : 'N/A'}</div>
                        <div className="text-[10px] text-slate-400">02:00 PM</div>
                        {isPicked && <div className="text-[10px] font-black text-blue-700">PICKED UP</div>}
                        {isReady  && <div className="text-[10px] font-black text-green-700">READY(P)</div>}
                        {t.status === 'open' && <div className="text-[10px] font-black text-orange-600">OPEN</div>}
                      </td>
                      {/* Pcs */}
                      <td className="px-2 py-1.5 border-r border-slate-200 text-center">{t.pieces}</td>
                      {/* Rack No */}
                      <td className="px-2 py-1.5 border-r border-slate-200 text-center">{t.rackNo ?? ''}</td>
                      {/* Total */}
                      <td className="px-2 py-1.5 border-r border-slate-200 font-mono text-right">
                        <div>{Number(t.total).toFixed(2)}</div>
                        {t.discount > 0 && <div className="text-[10px] text-slate-400">${(Number(t.total) - Number(t.discount)).toFixed(2)}</div>}
                      </td>
                      {/* Usr */}
                      <td className="px-2 py-1.5 border-r border-slate-200 text-center font-bold">{usr}</td>
                      {/* Drop / Modified */}
                      <td className="px-2 py-1.5 leading-tight text-[10px]">
                        <div>{fmtShort(t.createdAt)}</div>
                        <div className="text-slate-400">{fmt(t.closedAt ?? t.createdAt)}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── BOTTOM ACTION BAR ── */}
      <div className="flex flex-wrap items-center gap-1.5 px-2 pb-2 pt-2 lg:pt-0 shrink-0 bg-slate-700">

        <ActionBtn icon="🔍" label="Show Pickup Proof" />
        <ActionBtn icon="🖼️" label="Show Picture" />
        <ActionBtn icon="📋" label="W/S Ticket"
          onClick={() => selectedTicketId && setLocation(`/edit-ticket?ticketId=${selectedTicketId}&from=/pickup${customerId ? `?customerId=${customerId}` : ''}`)} />
        <ActionBtn icon="📦" label="Pick Up"
          disabled={!selectedTicketId || ticket?.status === 'closed'}
          onClick={handlePickUp}
          accent="blue" />

        {/* Date/time display */}
        <div className="flex flex-col items-center justify-center px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-600 min-w-[5.5rem]">
          <span className="text-[10px] font-bold text-slate-300 text-center leading-tight whitespace-nowrap">
            {nowStr()}
          </span>
        </div>

        <ActionBtn icon="🏷️" label="Change Room/Name" />
        <ActionBtn icon="↩️" label="Unpickup"
          disabled={!selectedTicketId || ticket?.status !== 'closed'}
          onClick={handleUnpickup}
          accent="orange" />
        <ActionBtn icon="🖨️" label="Print Ticket"
          disabled={!selectedTicketId}
          onClick={handlePrint} />

        {/* Void — with confirm step */}
        <button
          disabled={!selectedTicketId}
          onClick={handleVoid}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-2 rounded-xl
            border-2 transition-all active:scale-95 min-w-[4.5rem]
            disabled:opacity-40 disabled:cursor-not-allowed
            ${voidConfirm
              ? 'bg-red-700 border-red-500 animate-pulse'
              : 'bg-slate-800 border-slate-500 hover:border-red-500 hover:bg-red-900/30'}`}
        >
          <span className="text-2xl leading-none">🚫</span>
          <span className="text-[9px] font-bold text-slate-300 text-center">{voidConfirm ? 'Confirm?' : 'Void'}</span>
        </button>

        {/* Close — green circle */}
        <button
          onClick={() => { if (voidConfirm) { setVoidConfirm(false); return; } setLocation('/pos' + (customerId ? `?customerId=${customerId}` : '')); }}
          className="flex flex-col items-center justify-center gap-0.5 px-3 py-2 rounded-xl bg-slate-800 border-2 border-slate-500 hover:border-green-500 transition-all active:scale-95 min-w-[4.5rem] group"
        >
          <span className="w-7 h-7 rounded-full bg-green-500 group-hover:bg-green-400 flex items-center justify-center transition-colors">
            <span className="text-white text-sm font-black">●</span>
          </span>
          <span className="text-[9px] font-bold text-slate-300">{voidConfirm ? 'Cancel' : 'Close'}</span>
        </button>
      </div>

      {/* Void confirmation overlay */}
      {voidConfirm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-slate-800 border-2 border-red-500 rounded-2xl p-8 max-w-sm w-full shadow-2xl">
            <div className="text-red-400 text-5xl text-center mb-4">🚫</div>
            <h2 className="text-white font-black text-xl text-center mb-2">Void Ticket?</h2>
            <p className="text-slate-300 text-sm text-center mb-6">
              This will mark ticket <span className="font-mono font-bold text-orange-300">#{ticket?.ticketNo}</span> as voided. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setVoidConfirm(false)}
                className="flex-1 py-3 rounded-xl bg-slate-700 border-2 border-slate-500 text-white font-black hover:border-slate-300 transition-colors">
                Cancel
              </button>
              <button onClick={handleVoid}
                className="flex-1 py-3 rounded-xl bg-red-600 border-2 border-red-400 text-white font-black hover:bg-red-700 transition-colors">
                Void Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
