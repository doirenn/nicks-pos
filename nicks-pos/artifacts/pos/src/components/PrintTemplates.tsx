import React from 'react';
import { generateCode128 } from '@/lib/code128';
import { Ticket } from '@/store';

/** YYYY-MM-DD or ISO → DD/M/YYYY (no leading zeros, as on the physical label) */
function formatLabelDate(dateStr: string) {
  const d = new Date(dateStr.length === 10 ? dateStr + 'T00:00:00' : dateStr);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-CA'); // YYYY-MM-DD
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/* ── receipt helpers ──────────────────────────────────────────────────────── */
const SEP_HASH = '#'.repeat(42);
const SEP_STAR = '*'.repeat(42);
const SEP_DOT  = '.'.repeat(42);
const SEP_DASH = '-'.repeat(42);

function fmtReceiptDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-US', {
    month: 'short', day: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
}
function fmtReadyDate(iso: string) {
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
  const day  = d.toLocaleDateString('en-US', { weekday: 'short' });
  const date = `${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}/${d.getFullYear()}`;
  const time = `${String(d.getHours()).padStart(2,'0')}:00 PM`;
  return { day, date, time };
}

function Row({ left, right, bold }: { left: string; right?: string; bold?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: bold ? 'bold' : 'normal' }}>
      <span>{left}</span>
      {right !== undefined && <span>{right}</span>}
    </div>
  );
}

function SingleReceiptCopy({ ticket, copyLabel }: { ticket: Ticket; copyLabel: string }) {
  const barcodeBits = generateCode128(ticket.ticketNo ?? String(ticket.id));
  const c = ticket.customer;

  // Customer name: Last, First
  const custName = c
    ? `${c.lastName ?? ''}, ${c.firstName ?? ''}`.replace(/^, |, $/, '')
    : `Acct #${ticket.customerId}`;

  // Address line
  const custAddr = c
    ? [c.address, c.city, c.province, c.postalCode].filter(Boolean).join(', ')
    : '';

  // Customer type short code (P-R-1 style)
  const typeCode = (c?.type ?? 'Regular')
    .replace('Regular', 'R-1')
    .replace('Instant Charge CC', 'IC-1')
    .replace('Monthly Charge CC', 'MC-1')
    .replace('Monthly Charge Check', 'MC-2')
    .replace('Group Account', 'GRP')
    .replace('Hotel Guest', 'HTL')
    .replace('Benefit', 'BEN')
    .replace('Wholesale', 'WHL');
  const acctType = `P-${typeCode}`;

  // Rack / technician info
  const rackNo = ticket.rackNo ?? '';
  const techParts = (ticket.technicianLocation ?? '').split('@');
  const techCode = techParts[0]?.trim() ?? '';

  const ready = ticket.readyDate ? fmtReadyDate(ticket.readyDate) : null;

  const cell: React.CSSProperties = {
    fontFamily: '"Courier New", Courier, monospace',
    fontSize: '11px', color: '#000', background: '#fff',
    width: '8cm', padding: '6px 8px',
    boxSizing: 'border-box',
  };
  const sep: React.CSSProperties = { fontSize: '10px', letterSpacing: '-0.5px', overflow: 'hidden', whiteSpace: 'nowrap' };

  return (
    <div style={cell}>

      {/* ── 1. Ticket number + copy label ─── */}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '2px' }}>
        <span style={{ fontWeight: 'bold', fontSize: '18px', letterSpacing: '0.5px' }}>{ticket.ticketNo}</span>
        <span style={{ fontSize: '10px' }}>-{copyLabel}</span>
      </div>

      {/* ── 2. Store name + address + phone ─ */}
      <div style={{ fontWeight: 'bold', fontSize: '13px' }}>Nick's Shoe Repair</div>
      <div style={{ fontSize: '10px' }}>119 Yonge St, Toronto, Ontario  M5C 1W4</div>
      <div style={{ fontSize: '10px' }}>(416) 924-5930</div>

      {/* ── ### separator ─────────────────── */}
      <div style={sep}>{SEP_HASH}</div>

      {/* ── 3. Customer name + drop-off date/time ─ */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontWeight: 'bold', fontSize: '12px' }}>{custName}</span>
        <span style={{ fontSize: '10px' }}>{fmtReceiptDateTime(ticket.createdAt)}</span>
      </div>

      {/* ── 4. Pieces / rack / tech ───────── */}
      <div style={{ fontSize: '10px' }}>
        {ticket.pieces}&nbsp;&nbsp;{rackNo}&nbsp;&nbsp;{techCode}
      </div>

      {/* ── *** separator ─────────────────── */}
      <div style={sep}>{SEP_STAR}</div>

      {/* ── 5. Customer address ───────────── */}
      {custAddr && <div style={{ fontSize: '10px' }}>{custAddr}</div>}

      {/* ── 6. Acct / type / phone ────────── */}
      <div style={{ fontSize: '10px', display: 'flex', justifyContent: 'space-between' }}>
        <span>Acct:{c?.acctNo ?? ticket.customerId}</span>
        <span>{acctType}</span>
        <span>{c?.phone ?? ''}</span>
      </div>

      {/* ── --- separator ─────────────────── */}
      <div style={sep}>{SEP_DASH}</div>

      {/* ── 7. Items ──────────────────────── */}
      {(ticket.items ?? []).map((item, i) => (
        <div key={i} style={{ marginBottom: '6px' }}>
          {/* qty + description + price */}
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>1 {item.description} (1)</span>
            <span>${Number(item.price).toFixed(2)}</span>
          </div>
          {/* color / material — indented */}
          {(item.color || item.material) && (
            <div style={{ paddingLeft: '12px', fontSize: '10px' }}>
              {[item.color, item.material].filter(Boolean).join(', ')}
            </div>
          )}
          {/* service description — bold, indented */}
          <div style={{ paddingLeft: '12px', fontWeight: 'bold', fontSize: '10px' }}>
            {SERVICE_NAMES[item.serviceCode] ?? item.serviceCode}
          </div>
        </div>
      ))}

      {/* Notes (if any) */}
      {ticket.notes?.trim() && (
        <div style={{ fontSize: '10px', fontStyle: 'italic', marginBottom: '4px' }}>
          Note: {ticket.notes.trim()}
        </div>
      )}

      {/* spacer */}
      <div style={{ height: '8px' }} />

      {/* ── ... separator ─────────────────── */}
      <div style={sep}>{SEP_DOT}</div>

      {/* ── 8. Totals block ───────────────── */}
      <div style={{ fontSize: '11px' }}>
        {/* Pieces label left + subtotal right */}
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>{ticket.pieces} PIECES</span>
          <span style={{ display: 'flex', gap: '8px' }}>
            <span>SubTotal:</span>
            <span style={{ minWidth: '52px', textAlign: 'right' }}>${Number(ticket.subtotal).toFixed(2)}</span>
          </span>
        </div>
        {(ticket.discount ?? 0) > 0 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <span>Discount:</span>
            <span style={{ minWidth: '52px', textAlign: 'right' }}>-${Number(ticket.discount).toFixed(2)}</span>
          </div>
        )}
        {[
          ['Tax:',          `$${Number(ticket.tax).toFixed(2)}`],
          ['Total:',        `$${Number(ticket.total).toFixed(2)}`],
          ['Paid Amount:',  `$${Number(ticket.paid ?? 0).toFixed(2)}`],
          ['Balance:',      `$${Number(ticket.balance ?? ticket.total - (ticket.paid ?? 0)).toFixed(2)}`],
        ].map(([label, val]) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <span>{label}</span>
            <span style={{ minWidth: '52px', textAlign: 'right' }}>{val}</span>
          </div>
        ))}
      </div>

      {/* ── 9. Ready date — large with bold day + time ─ */}
      {ready && (
        <div style={{ margin: '6px 0 4px', fontSize: '11px' }}>
          {'Ready: '}
          <span style={{ fontWeight: 'bold', fontSize: '14px' }}>{ready.day}</span>
          {ready.date}
          <span style={{ fontWeight: 'bold', fontSize: '14px' }}>{ready.time}</span>
        </div>
      )}

      {/* ── 10. Barcode ───────────────────── */}
      <div style={{ display: 'flex', height: '40px', width: '100%', margin: '4px 0' }}>
        {barcodeBits.map((bit, i) => (
          <div key={i} style={{ flex: '1', backgroundColor: bit ? '#000' : 'transparent', height: '100%' }} />
        ))}
      </div>

      {/* ── 11. REG/PICKUP black box ──────── */}
      <div style={{
        background: '#000', color: '#fff',
        fontWeight: 'bold', fontSize: '20px', letterSpacing: '3px',
        textAlign: 'center', padding: '6px 0', margin: '4px 0 8px',
      }}>
        REG/PICKUP
      </div>

      {/* ── 12. Footer ────────────────────── */}
      <div style={{ fontSize: '9px', textAlign: 'center', lineHeight: '1.5' }}>
        <div>Thank You for Your Business</div>
        <div>Not Responsible For Items Left For Over 30 Days</div>
        <div>HST# 747746329RT0001</div>
      </div>
    </div>
  );
}

const SERVICE_NAMES: Record<string, string> = {
  R: 'Repair',
  A: 'Alteration',
  S: 'Professional Shine',
  D: 'Cleaning',
  C: 'Cleaning',
};

/** Returns the full description line for one ticket item. */
function itemDescLine(item: { description?: string; color?: string | null; material?: string | null; brand?: string | null }) {
  const parts: string[] = [];
  if (item.description) parts.push(item.description);
  const detail = [item.color, item.material].filter(Boolean).join(' ');
  if (detail) parts.push(detail);
  return parts.join(' - ');
}

export function ReceiptPrint({ ticket }: { ticket: Ticket | null }) {
  if (!ticket) return null;

  return (
    <div>
      <SingleReceiptCopy ticket={ticket} copyLabel="Store Copy" />
      {/* Tear-off separator between copies */}
      <div style={{ width: '8cm', borderTop: '1px dashed #000', margin: '4px 0', fontFamily: 'monospace', fontSize: '9px', textAlign: 'center', color: '#000' }}>
        ✂ ─────────────────────────── ✂
      </div>
      <SingleReceiptCopy ticket={ticket} copyLabel="Customer Copy" />
    </div>
  );
}

/** Format date as MM/DD to match physical label (e.g. 06/23) */
function fmtMMDD(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.length === 10 ? dateStr + 'T00:00:00' : dateStr);
  if (isNaN(d.getTime())) return '—';
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

export function LabelPrint({ ticket }: { ticket: Ticket | null }) {
  if (!ticket) return null;

  const barcodeBits = generateCode128(ticket.ticketNo ?? String(ticket.id));
  const serviceCode = (ticket.items?.[0]?.serviceCode ?? 'R').toUpperCase();

  // Full description: service description + material/color detail on next line
  const descLine1 = ticket.items?.[0]?.description ?? '';
  const descLine2 = [ticket.items?.[0]?.color, ticket.items?.[0]?.material]
    .filter(Boolean).join(', ');

  const inDate  = fmtMMDD(ticket.createdAt);
  const outDate = fmtMMDD(ticket.readyDate);

  /*
   * Physical label layout (matches the scanned reference):
   *
   *  ┌─────────────────────────┐
   *  │ In: 06/23   Out: 06/26  │  ← small monospace, one line
   *  │ 01-125795               │  ← ticket no., very large bold
   *  │ ▌▌ ▌▌▌ ▌ ▌▌▌ ▌ ▌▌▌▌▌▌ │  ← barcode, full width
   *  │ ▓R▓  Clean, Recondition │  ← service code box + description
   *  │      & Polish           │
   *  └─────────────────────────┘
   *
   * Two identical copies side-by-side on one 6cm sheet.
   */
  const LabelCell = () => (
    <div style={{
      width: '2.85cm',
      height: '3.5cm',
      padding: '3px 3px 2px',
      fontFamily: '"Courier New", Courier, monospace',
      border: '1px solid #ccc',
      background: '#fff',
      color: '#000',
      display: 'flex',
      flexDirection: 'column',
      gap: '0',
      boxSizing: 'border-box',
      overflow: 'hidden',
    }}>

      {/* ── Row 1: In / Out dates on one line ── */}
      <div style={{ fontSize: '6.5px', letterSpacing: '0.02em', lineHeight: '1.3', whiteSpace: 'nowrap' }}>
        In:&nbsp;{inDate}&nbsp;&nbsp;&nbsp;Out:&nbsp;{outDate}
      </div>

      {/* ── Row 2: Ticket number — large bold ── */}
      <div style={{
        fontSize: '13px',
        fontWeight: 'bold',
        letterSpacing: '0.03em',
        lineHeight: '1.2',
        margin: '1px 0',
        whiteSpace: 'nowrap',
      }}>
        {ticket.ticketNo}
      </div>

      {/* ── Row 3: Barcode — full width ── */}
      <div style={{ display: 'flex', height: '22px', width: '100%', margin: '1px 0' }}>
        {barcodeBits.map((bit, i) => (
          <div
            key={i}
            style={{
              flex: '1',
              backgroundColor: bit ? '#000' : 'transparent',
              height: '100%',
            }}
          />
        ))}
      </div>

      {/* ── Row 4: Service code black box + description ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '3px', marginTop: '2px', flex: '1' }}>

        {/* Black box with white letter — exactly matches physical label */}
        <div style={{
          backgroundColor: '#000',
          color: '#fff',
          fontWeight: 'bold',
          fontSize: '10px',
          width: '14px',
          height: '14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          lineHeight: '1',
        }}>
          {serviceCode}
        </div>

        {/* Description lines */}
        <div style={{ fontSize: '6.5px', lineHeight: '1.35', overflow: 'hidden' }}>
          {descLine1 && <div style={{ wordBreak: 'break-word' }}>{descLine1}</div>}
          {descLine2 && <div style={{ wordBreak: 'break-word', color: '#333' }}>{descLine2}</div>}
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ display: 'flex', gap: '1mm', width: '6cm' }}>
      <LabelCell />
      <LabelCell />
    </div>
  );
}
