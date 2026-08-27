import React, { useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { useListTickets, useListCustomers, type Ticket, type Customer } from '@workspace/api-client-react';
import {
  formatStopAddress,
  loadRouteOrder,
  saveRouteOrder,
  sortStops,
  type RouteStop,
} from '@/lib/deliveryRoute';

function ticketLabel(ticket: Ticket): string {
  return ticket.ticketNo ?? String(ticket.id);
}

function buildStops(tickets: Ticket[], customers: Customer[]): RouteStop[] {
  const byId = new Map(customers.map((c) => [c.id, c]));
  return tickets
    .filter((t) => t.status === 'ready' || t.status === 'open')
    .map((t) => {
      const customer = byId.get(t.customerId);
      const name = customer
        ? `${customer.firstName} ${customer.lastName}`.trim()
        : `Customer #${t.customerId}`;
      return {
        ticketId: t.id,
        ticketNo: ticketLabel(t),
        customerName: name,
        address: customer?.address ?? '',
        city: [customer?.city, customer?.province, customer?.postalCode].filter(Boolean).join(' '),
        phone: customer?.phone ?? '',
        status: t.status,
        readyDate: t.readyDate,
        pieces: t.pieces ?? 1,
        total: t.total ?? 0,
      };
    });
}

export default function DeliveryRoute() {
  const [, setLocation] = useLocation();
  const { data: tickets = [], isLoading } = useListTickets();
  const { data: customers = [] } = useListCustomers();
  const [order, setOrder] = useState<number[]>(() => loadRouteOrder());
  const [notice, setNotice] = useState('');

  const stops = useMemo(
    () => sortStops(buildStops(tickets, customers), order),
    [tickets, customers, order],
  );

  const move = (index: number, delta: number) => {
    const next = stops.map((s) => s.ticketId);
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
    saveRouteOrder(next);
  };

  const printSheet = () => {
    const html = `<!doctype html><title>Delivery Route</title>
      <h1>Best Foot Forward — Delivery Route</h1>
      <p>${new Date().toLocaleString('en-CA')}</p>
      <ol>${stops.map((s) => `<li><strong>${s.ticketNo}</strong> — ${s.customerName}<br/>${formatStopAddress(s)} · ${s.phone || 'no phone'} · ${s.pieces} pc · $${s.total.toFixed(2)}</li>`).join('')}</ol>`;
    const popup = window.open('', 'route-print', 'width=720,height=900');
    if (!popup) {
      setNotice('Pop-up blocked. Allow pop-ups to print the route sheet.');
      return;
    }
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    popup.print();
  };

  return (
    <div className="p-6 md:p-8 h-full overflow-y-auto max-w-5xl mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-bff-text">Delivery Route</h1>
          <p className="text-bff-muted font-medium mt-1">
            Sequence ready and open tickets for hotel / commercial pickup runs.
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => setLocation('/management')}>Back</button>
          <button className="btn-primary" data-testid="btn-print-route" onClick={printSheet}>
            Print sheet
          </button>
        </div>
      </div>

      {notice && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{notice}</div>
      )}

      {isLoading ? (
        <p className="text-bff-muted">Loading tickets…</p>
      ) : stops.length === 0 ? (
        <div className="card p-8 text-center text-bff-muted">
          No open or ready tickets to route. Drop work at the counter first, then build the run here.
        </div>
      ) : (
        <ol className="flex flex-col gap-3">
          {stops.map((stop, index) => (
            <li
              key={stop.ticketId}
              className="card p-4 flex flex-col md:flex-row md:items-center gap-3 border border-bff-border"
              data-testid={`route-stop-${stop.ticketId}`}
            >
              <div className="text-2xl font-black text-bff-nav w-10">{index + 1}</div>
              <div className="flex-1">
                <div className="font-bold text-bff-text">{stop.ticketNo} · {stop.customerName}</div>
                <div className="text-sm text-bff-muted">{formatStopAddress(stop)}</div>
                <div className="text-xs text-bff-muted mt-1">
                  {stop.status} · {stop.pieces} pc · ${stop.total.toFixed(2)}
                  {stop.phone ? ` · ${stop.phone}` : ''}
                </div>
              </div>
              <div className="flex gap-2">
                <button className="btn-secondary px-3" disabled={index === 0} onClick={() => move(index, -1)}>Up</button>
                <button className="btn-secondary px-3" disabled={index === stops.length - 1} onClick={() => move(index, 1)}>Down</button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
