import React, { useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Ticket } from '@/store';
import { NumericKeypad } from '@/components/NumericKeypad';
import { useListTickets, useUpdateTicket, getListTicketsQueryKey } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { LabelPrint } from '@/components/PrintTemplates';
import { openPrintWindow, fillAndPrintWindow, printElement } from '@/lib/print';

export default function Racking() {
  const queryClient = useQueryClient();
  const { data: openTickets = [], isLoading } = useListTickets({ status: 'open' });
  const updateTicket = useUpdateTicket();

  const [selectedUnracked, setSelectedUnracked] = useState<Ticket | null>(null);
  const [selectedRacked, setSelectedRacked] = useState<Ticket | null>(null);
  const [rackInput, setRackInput] = useState('');

  const labelContainerRef = useRef<HTMLDivElement>(null);

  const unrackedTickets = openTickets.filter((t: Ticket) => !t.rackNo);
  const rackedTickets = openTickets.filter((t: Ticket) => !!t.rackNo);

  const handleAssign = () => {
    if (!selectedUnracked || !rackInput) return;
    const ticketToPrint: Ticket = { ...selectedUnracked, rackNo: rackInput, technicianLocation: `Rack ${rackInput}` };

    // Open the print window synchronously while the click gesture is still active,
    // so browsers don't treat it as an unsolicited popup.
    const printWin = openPrintWindow();

    updateTicket.mutate({ id: selectedUnracked.id, data: { rackNo: rackInput, technicianLocation: `Rack ${rackInput}` } }, {
       onSuccess: () => {
         queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
         setRackInput('');
         setSelectedUnracked(null);
         if (printWin) {
           const html = renderToStaticMarkup(<LabelPrint ticket={ticketToPrint} />);
           fillAndPrintWindow(printWin, html, 'labels');
         }
       },
       onError: () => {
         if (printWin) printWin.close();
       },
    });
  };

  const handleUnrack = () => {
    if (!selectedRacked) return;
    updateTicket.mutate({ id: selectedRacked.id, data: { rackNo: '', technicianLocation: '' } }, {
       onSuccess: () => {
         queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
         setSelectedRacked(null);
       }
    });
  };

  const handlePrintLabel = () => {
    if (!labelContainerRef.current || !selectedRacked) return;
    printElement(labelContainerRef.current, 'labels');
  };

  const renderTable = (tickets: Ticket[], selectedId: number | undefined, onSelect: (t: Ticket) => void) => (
    <div className="overflow-x-auto flex-1 relative bg-white">
      {isLoading && <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-10"></div>}
      <table className="w-full text-sm text-left">
        <thead className="bg-bff-surface-2 text-bff-muted font-semibold sticky top-0">
          <tr>
            <th className="p-4 border-b border-bff-border">Ticket No</th>
            <th className="p-4 border-b border-bff-border">Ready Date</th>
            <th className="p-4 border-b border-bff-border">Rack/Loc</th>
          </tr>
        </thead>
        <tbody>
          {tickets.length === 0 ? (
            <tr><td colSpan={3} className="p-8 text-center text-bff-muted italic">No tickets found.</td></tr>
          ) : (
            tickets.map(t => (
              <tr
                key={t.id}
                onClick={() => onSelect(t)}
                className={`border-b border-bff-border cursor-pointer transition-colors ${selectedId === t.id ? 'bg-bff-accent/20' : 'hover:bg-bff-surface-2'}`}
              >
                <td className="p-4 font-mono font-bold">{t.ticketNo}</td>
                <td className="p-4 font-medium">{t.readyDate || 'N/A'}</td>
                <td className="p-4 font-mono font-semibold text-bff-info">{t.rackNo || t.technicianLocation || '—'}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );

  const activeTicket = selectedRacked || selectedUnracked;

  return (
    <div className="flex flex-col md:flex-row h-full bg-bff-surface-2 overflow-hidden">
      {/* Hidden label print container — used by the manual reprint button */}
      <div ref={labelContainerRef} style={{ display: 'none' }}>
        <LabelPrint ticket={selectedRacked} />
      </div>

      {/* LEFT: Tables */}
      <div className="flex-1 flex flex-col p-4 md:p-6 gap-6 overflow-y-auto">

        {/* Unracked Tickets */}
        <div className="card flex-1 flex flex-col min-h-[300px] border border-bff-border overflow-hidden">
          <div className="p-5 border-b border-bff-border bg-white flex items-center justify-between">
            <h2 className="section-header text-bff-warning flex items-center gap-2">
              <span className="text-xl">⚠️</span> Unracked Tickets
            </h2>
            <span className="badge-warning text-sm">{unrackedTickets.length}</span>
          </div>
          {renderTable(unrackedTickets, selectedUnracked?.id, (t) => { setSelectedUnracked(t); setSelectedRacked(null); })}
        </div>

        {/* Racked Tickets */}
        <div className="card flex-1 flex flex-col min-h-[300px] border border-bff-border overflow-hidden">
          <div className="p-5 border-b border-bff-border bg-white flex items-center justify-between">
            <h2 className="section-header text-bff-success flex items-center gap-2">
              <span className="text-xl">✅</span> Racked Tickets
            </h2>
            <span className="badge-success text-sm">{rackedTickets.length}</span>
          </div>
          {renderTable(rackedTickets, selectedRacked?.id, (t) => { setSelectedRacked(t); setSelectedUnracked(null); })}
        </div>

      </div>

      {/* RIGHT SIDEBAR: Controls */}
      <div className="w-full md:w-[320px] bg-bff-sidebar flex flex-col border-t md:border-t-0 md:border-l border-bff-border shrink-0 md:overflow-y-auto">
        <div className="p-6 border-b border-bff-border bg-white text-center">
          <h2 className="section-header mb-1">Assign Rack</h2>
          <p className="text-sm text-bff-muted font-medium">Select an unracked ticket first</p>
        </div>

        <div className="p-6 flex flex-col items-center gap-6">
          <div className="w-full">
            <div className="bg-white border-2 border-bff-border rounded-xl h-16 flex items-center justify-center text-3xl font-mono font-bold tracking-widest text-bff-text shadow-inner">
              {rackInput || <span className="text-bff-muted/30">___</span>}
            </div>
          </div>

          <div className="w-full">
            <NumericKeypad value={rackInput} onChange={setRackInput} onEnter={handleAssign} />
          </div>

          <div className="w-full flex flex-col gap-3 mt-4">
            <button
              onClick={handleAssign}
              disabled={!selectedUnracked || !rackInput || updateTicket.isPending}
              className="btn-accent w-full py-4 text-lg border border-bff-accent-dark/20 shadow-sm disabled:opacity-50"
            >
              Assign Rack
            </button>
            <button
              onClick={handlePrintLabel}
              disabled={!selectedRacked}
              className="btn-primary w-full py-3 border border-bff-border shadow-sm disabled:opacity-50"
            >
              🖨 Print Rack Label
            </button>
            <button
              onClick={handleUnrack}
              disabled={!selectedRacked || updateTicket.isPending}
              className="btn-secondary w-full py-4 border border-bff-border bg-white disabled:opacity-50 text-bff-danger"
            >
              Remove from Rack
            </button>
          </div>

          {activeTicket && (
            <div className="card w-full p-4 mt-auto border border-bff-border shadow-sm text-center">
              <div className="text-sm text-bff-muted font-semibold uppercase tracking-wider mb-1">Selected Ticket</div>
              <div className="font-mono text-xl font-bold">{activeTicket.ticketNo}</div>
              <div className="text-sm font-medium mt-1">
                {activeTicket.customer?.firstName} {activeTicket.customer?.lastName}
              </div>
              {activeTicket.rackNo && (
                <div className="text-sm font-mono font-bold text-bff-info mt-1">
                  Rack {activeTicket.rackNo}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
