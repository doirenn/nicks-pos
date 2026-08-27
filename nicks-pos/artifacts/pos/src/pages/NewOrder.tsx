import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { useStore, TicketItem, saveOrderDraft, loadOrderDraft, clearOrderDraft, Ticket } from '@/store';
import { useGetCustomer, useCreateTicket, useCreatePayment } from '@workspace/api-client-react';
import { DateInput } from '@/components/DateInput';
import { TouchInput } from '@/components/TouchInput';
import { TouchTextarea } from '@/components/TouchTextarea';
import { ReceiptPrint, LabelPrint } from '@/components/PrintTemplates';
import { printElement } from '@/lib/print';
import { q } from '@/lib/queryEnabled';
import { loadPriceCodes } from '@/lib/priceCodes';

// ── Static data ──────────────────────────────────────────────────────────────

const ITEM_TYPES = [
  { label: "Women's Heel",    icon: '👠' },
  { label: "Women's Flat",    icon: '🥿' },
  { label: "Women's Boot",    icon: '👢' },
  { label: "Women's Sneaker", icon: '👟' },
  { label: 'Others',          icon: '❔' },
  { label: "Men's Dress",     icon: '👞' },
  { label: "Men's Half Boot", icon: '🥾' },
  { label: "Men's Sneaker",   icon: '👟' },
  { label: 'Garment',         icon: '👔' },
  { label: 'Bag',             icon: '👜' },
];

const COLORS = [
  { name: 'Beige',    hex: '#E8DCC8', dark: false },
  { name: 'Black',    hex: '#1C1C1C', dark: true  },
  { name: 'Blue',     hex: '#2563EB', dark: true  },
  { name: 'Brown',    hex: '#7C4A1E', dark: true  },
  { name: 'Burgundy', hex: '#7F1734', dark: true  },
  { name: 'Gray',     hex: '#6B7280', dark: true  },
  { name: 'Green',    hex: '#16A34A', dark: true  },
  { name: 'Multi',    hex: null,      dark: false },
  { name: 'Navy',     hex: '#1E3A5F', dark: true  },
  { name: 'Orange',   hex: '#EA580C', dark: true  },
  { name: 'Pink',     hex: '#F9A8D4', dark: false },
  { name: 'Red',      hex: '#DC2626', dark: true  },
  { name: 'White',    hex: '#F9FAFB', dark: false },
  { name: 'Yellow',   hex: '#EAB308', dark: false },
];

const MATERIALS = ['Leather','Suede','Nubuck','Patent','Fabric','Synthetic','Exotic','Other'];

const SERVICES = [
  { code: 'R' as const, label: 'REPAIR',         color: 'bg-orange-500', hover: 'hover:bg-orange-600', ring: 'ring-orange-500' },
  { code: 'A' as const, label: 'ALTERATION',     color: 'bg-blue-500',   hover: 'hover:bg-blue-600',   ring: 'ring-blue-500'   },
  { code: 'S' as const, label: 'SHINE & CLEAN',  color: 'bg-green-600',  hover: 'hover:bg-green-700',  ring: 'ring-green-600'  },
  { code: 'D' as const, label: 'RECONDITIONING', color: 'bg-yellow-600', hover: 'hover:bg-yellow-700', ring: 'ring-yellow-600' },
];

const BRANDS = [
  '', 'Bally','Blundstone','Bruno Magli','Canada West',"Church's",'Cole Haan',
  'Dr. Martens','Ecco','Ferragamo','Frye','Giorgio Armani','Gucci',
  'Johnston & Murphy','Louis Vuitton','Prada','Red Wing','Timberland',"Tod's",'UGG','Versace','Other',
];

const TENDER_TYPES = ['Cash','Credit Card','Check','Store Card','On Account'] as const;

// ── Helpers ──────────────────────────────────────────────────────────────────

function nudge(val: string, delta: number): string {
  const n = parseFloat(val) || 0;
  return Math.max(0, n + delta).toFixed(2);
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function NewOrder() {
  const [, setLocation] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const customerId = searchParams.get('customerId');
  const { currentUser } = useStore();

  const { data: customer, isLoading } = useGetCustomer(Number(customerId), { query: q({ enabled: !!customerId }) });
  const createTicket  = useCreateTicket();
  const createPayment = useCreatePayment();

  const customerIdNum = Number(customerId);
  const savedDraft = customerId && currentUser ? loadOrderDraft(currentUser.id, customerIdNum) : null;

  // ── Item-form state
  const [itemType,     setItemType]     = useState("Women's Heel");
  const [color,        setColor]        = useState('Black');
  const [material,     setMaterial]     = useState('Leather');
  const [service,      setService]      = useState<'R'|'A'|'S'|'D'>('R');
  const [price,        setPrice]        = useState('15.00');
  const [brand,        setBrand]        = useState('');
  const [description,  setDescription]  = useState('');

  // ── Order-level state (draft-restored)
  const [items,     setItems]     = useState<TicketItem[]>(() => savedDraft?.items ?? []);
  const [technician, setTechnician] = useState<string>('');
  const [location_,  setLocation_] = useState<string>("Nick's");
  const [readyDate,  setReadyDate] = useState(savedDraft?.readyDate ?? '');
  const [pieces,     setPieces]    = useState<number>(Number(savedDraft?.pieces) || 1);

  // Auto-select current user as technician
  useEffect(() => {
    if (!currentUser) return;
    const known = ['Sam', 'Kamal'];
    setTechnician(known.includes(currentUser.name) ? currentUser.name : 'Sam');
  }, [currentUser]);

  // Persist draft
  useEffect(() => {
    if (customerId && currentUser) {
      saveOrderDraft(currentUser.id, customerIdNum, items, {
        readyDate, pieces: String(pieces), technicianLocation: `${technician} / ${location_}`,
      });
    }
  }, [items, readyDate, pieces, technician, location_, customerIdNum, customerId, currentUser]);

  // ── Error state
  const [ticketError,  setTicketError]  = useState('');
  const [paymentError, setPaymentError] = useState('');

  // ── Discount state
  const [discountType,  setDiscountType]  = useState<'$' | '%'>('$');
  const [discountValue, setDiscountValue] = useState('');

  // ── Payment modal state
  const [showPayModal,    setShowPayModal]    = useState(false);
  const [payMode,         setPayMode]         = useState<'none'|'deposit'|'full'>('none');
  const [depositStr,      setDepositStr]      = useState('');
  const [tender,          setTender]          = useState<string>('Cash');

  // ── Success modal
  const printContainerRef = useRef<HTMLDivElement>(null);
  const labelContainerRef = useRef<HTMLDivElement>(null);
  const [showPrintModal,      setShowPrintModal]      = useState(false);
  const [newTicket,           setNewTicket]           = useState<Ticket | null>(null);
  const [previewMode,         setPreviewMode]         = useState<null | 'receipt' | 'label'>(null);
  const [paymentSucceeded,    setPaymentSucceeded]    = useState(false);
  const [paymentActualAmt,    setPaymentActualAmt]    = useState(0);

  // ── Financials
  const subtotal     = items.reduce((s, i) => s + i.price, 0);
  const discountAmt  = discountValue
    ? discountType === '%'
      ? Math.min(subtotal * (parseFloat(discountValue) || 0) / 100, subtotal)
      : Math.min(parseFloat(discountValue) || 0, subtotal)
    : 0;
  const discountedSubtotal = subtotal - discountAmt;
  const tax          = discountedSubtotal * 0.13;
  const total        = discountedSubtotal + tax;

  // ── Handlers
  const handleAddItem = () => {
    const p = parseFloat(price);
    if (isNaN(p) || p <= 0) return;
    setItems(prev => [...prev, {
      serviceCode: service,
      description: `${itemType}${description ? ' – ' + description : ''}`,
      color, material,
      price: p,
      brand: brand || undefined,
    } as TicketItem]);
    setDescription('');
  };

  const removeItem = (i: number) => setItems(prev => prev.filter((_, idx) => idx !== i));

  const handleRegisterClick = () => {
    if (!customer || items.length === 0) return;
    setPayMode('none');
    setDepositStr('');
    setTender('Cash');
    setShowPayModal(true);
  };

  const handleConfirmRegister = () => {
    if (!customer) return;
    setShowPayModal(false);
    setTicketError('');
    setPaymentError('');

    const techLoc = `${technician} / ${location_}`;

    createTicket.mutate({
      data: {
        customerId: customer.id,
        technicianLocation: techLoc,
        readyDate: readyDate || new Date().toLocaleDateString('en-CA'),
        pieces,
        discount: discountAmt > 0 ? Math.round(discountAmt * 100) / 100 : undefined,
        notes: '',
        items: items.map(it => ({
          serviceCode: it.serviceCode,
          description: it.description,
          color:       it.color    || undefined,
          material:    it.material || undefined,
          brand:       it.brand    || undefined,
          price:       it.price,
        })),
      },
    }, {
      onSuccess: (ticket) => {
        if (currentUser) clearOrderDraft(currentUser.id);
        setNewTicket(ticket);
        setPaymentSucceeded(false);
        setPaymentActualAmt(0);

        // Derive payment from server-persisted totals (already rounded to cents)
        const serverTotal = Math.round(ticket.total * 100) / 100;
        const rawDeposit  = parseFloat(depositStr) || 0;
        const payAmt =
          payMode === 'full'    ? serverTotal :
          payMode === 'deposit' ? Math.min(Math.round(rawDeposit * 100) / 100, serverTotal) : 0;

        if (payAmt > 0 && ticket.id) {
          createPayment.mutate(
            { ticketId: ticket.id, data: { amount: payAmt, type: tender } },
            {
              onSuccess: async () => {
                // Refetch ticket so the receipt reflects the updated paid/balance fields
                try {
                  const resp = await fetch(`/api/tickets/${ticket.id}`, { credentials: 'same-origin' });
                  if (resp.ok) setNewTicket(await resp.json() as Ticket);
                } catch (_) { /* show original ticket if refetch fails */ }
                setPaymentSucceeded(true);
                setPaymentActualAmt(payAmt);
                setShowPrintModal(true);
              },
              onError: () => {
                // Payment failed — show ticket screen but never claim payment was collected
                setPaymentSucceeded(false);
                setPaymentError('Ticket created, but payment could not be recorded. Please record the payment manually.');
                setShowPrintModal(true);
              },
            },
          );
        } else {
          setShowPrintModal(true);
        }
      },
      onError: () => {
        setTicketError('Failed to create ticket. Please try again.');
        setShowPayModal(false);
      },
    });
  };

  const closePrintModal = () => {
    setShowPrintModal(false);
    setLocation(`/pos?customerId=${customer?.id}`);
  };

  const printFromPreview = () => {
    const ref = previewMode === 'receipt' ? printContainerRef : labelContainerRef;
    const type = previewMode === 'receipt' ? 'receipt' : 'labels';

    if (!ref.current) return;

    // Copy the printable markup during the click, then dismiss the app preview
    // before the browser displays its native print dialog.
    printElement(ref.current, type);
    closePrintModal();
  };

  // ── Guards
  if (isLoading)  return <div className="flex-1 flex items-center justify-center font-bold text-bff-muted">Loading…</div>;
  if (!customer)  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4">
      <p className="text-xl font-bold">No customer selected.</p>
      <button onClick={() => setLocation('/pos')} className="btn-primary">Return to POS</button>
    </div>
  );

  // ── Section label style
  const sectionLabel = 'text-[11px] font-bold tracking-widest text-bff-muted uppercase mb-2 block';

  return (
    <div className="flex flex-col md:flex-row h-full bg-white md:overflow-hidden overflow-y-auto">

      {/* Hidden print containers */}
      <div ref={printContainerRef} style={{ display: 'none' }}>
        <ReceiptPrint ticket={newTicket} />
      </div>
      <div ref={labelContainerRef} style={{ display: 'none' }}>
        <LabelPrint ticket={newTicket} />
      </div>

      {/* ── LEFT — item entry (scrollable) ─────────────────────────── */}
      <div className="flex-[3] flex flex-col md:overflow-y-auto border-b md:border-b-0 md:border-r border-bff-border shrink-0 md:shrink">
        {/* Header */}
        <div className="px-4 md:px-6 py-4 bg-bff-surface-2 border-b border-bff-border sticky top-0 z-10">
          <h2 className="text-lg font-bold flex items-center gap-2 text-bff-text">
            <span>👟</span> Add Service Item
          </h2>
        </div>

        <div className="p-4 md:p-6 flex flex-col gap-6">

          {/* ITEM TYPE */}
          <div>
            <span className={sectionLabel}>Item Type</span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {ITEM_TYPES.map(({ label, icon }) => (
                <button
                  key={label}
                  onClick={() => setItemType(label)}
                  className={`flex flex-col items-center gap-1.5 py-3 px-1 rounded-xl border-2 text-center transition-all
                    ${itemType === label
                      ? 'border-bff-accent bg-bff-accent/10 text-bff-accent font-semibold'
                      : 'border-bff-border bg-white hover:bg-bff-surface-2 text-bff-text'}`}
                >
                  <span className="text-2xl leading-none">{icon}</span>
                  <span className="text-[10px] font-semibold leading-tight">{label.toUpperCase()}</span>
                </button>
              ))}
            </div>
          </div>

          {/* COLOR */}
          <div>
            <span className={sectionLabel}>Color</span>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-3">
              {COLORS.map(({ name, hex, dark }) => (
                <button
                  key={name}
                  onClick={() => setColor(name)}
                  title={name}
                  className={`flex flex-col items-center gap-1 group`}
                >
                  <div
                    className={`w-9 h-9 rounded-full border-2 transition-all flex items-center justify-center
                      ${color === name ? 'border-bff-accent scale-110 shadow-md' : 'border-bff-border hover:scale-105'}`}
                    style={hex
                      ? { backgroundColor: hex }
                      : { background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}
                  >
                    {color === name && (
                      <span className={`text-sm font-bold ${dark ? 'text-white' : 'text-gray-700'}`}>✓</span>
                    )}
                  </div>
                  <span className={`text-[9px] font-semibold uppercase ${color === name ? 'text-bff-accent' : 'text-bff-muted'}`}>
                    {name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* BRAND */}
          <div>
            <span className={sectionLabel}>Brand</span>
            <select
              value={brand}
              onChange={e => setBrand(e.target.value)}
              className="w-full rounded-xl border border-bff-border px-4 py-2.5 bg-white outline-none focus:border-bff-accent focus:ring-1 focus:ring-bff-accent text-sm"
            >
              <option value="">Select Brand (optional)</option>
              {BRANDS.filter(Boolean).map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>

          {/* MATERIAL */}
          <div>
            <span className={sectionLabel}>Material</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MATERIALS.map(m => (
                <button
                  key={m}
                  onClick={() => setMaterial(m)}
                  className={`py-2.5 rounded-xl border-2 text-xs font-bold uppercase tracking-wide transition-all
                    ${material === m
                      ? 'border-bff-accent bg-bff-accent/10 text-bff-accent'
                      : 'border-bff-border bg-white hover:bg-bff-surface-2 text-bff-text'}`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* SERVICE */}
          <div>
            <span className={sectionLabel}>Service</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SERVICES.map(svc => (
                <button
                  key={svc.code}
                  onClick={() => setService(svc.code)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-white font-bold text-sm uppercase tracking-widest transition-all
                    ${svc.color} ${svc.hover}
                    ${service === svc.code ? `ring-2 ring-offset-1 ${svc.ring} opacity-100 scale-[1.02]` : 'opacity-80'}`}
                >
                  <span className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center text-xs font-black">
                    {svc.code}
                  </span>
                  {svc.label}
                </button>
              ))}
            </div>
          </div>

          {/* SERVICE PRICE */}
          <div>
            <span className={sectionLabel}>Service Price</span>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-bff-muted font-bold">$</span>
                <TouchInput
                  type="number"
                  step="0.25"
                  min="0"
                  value={price}
                  onChange={e => setPrice(e.target.value)}
                  label="Service Price"
                  className="w-full pl-7 pr-4 py-2.5 rounded-xl border border-bff-border bg-white outline-none focus:border-bff-accent font-mono text-lg font-bold"
                />
              </div>
              <div className="flex gap-2">
                {([-0.50, -0.25, +0.25, +0.50] as const).map(d => (
                  <button
                    key={d}
                    onClick={() => setPrice(nudge(price, d))}
                    className={`flex-1 px-3 py-2.5 rounded-xl border font-mono text-sm font-bold transition-colors
                      ${d < 0
                        ? 'border-red-200 text-red-600 bg-red-50 hover:bg-red-100'
                        : 'border-green-200 text-green-700 bg-green-50 hover:bg-green-100'}`}
                  >
                    {d > 0 ? `+${d.toFixed(2)}` : d.toFixed(2)}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {loadPriceCodes().slice(0, 8).map((code) => (
                <button
                  key={code.code}
                  type="button"
                  onClick={() => { setService(code.service); setPrice(code.price.toFixed(2)); setDescription(code.label); }}
                  className="text-xs font-bold border border-bff-border rounded-full px-3 py-1 hover:border-bff-accent hover:bg-bff-accent/10"
                >
                  {code.code} ${code.price.toFixed(0)}
                </button>
              ))}
            </div>
          </div>

          {/* JOB DESCRIPTION + ADD BUTTON */}
          <div>
            <span className={sectionLabel}>Job Description</span>
            <TouchTextarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              placeholder="Type additional notes here..."
              label="Job Description"
              className="w-full rounded-xl border border-bff-border px-4 py-3 bg-white outline-none focus:border-bff-accent resize-none text-sm"
            />
          </div>

          <button
            onClick={handleAddItem}
            disabled={!price || isNaN(parseFloat(price)) || parseFloat(price) <= 0}
            className="btn-accent w-full py-3.5 text-base font-bold disabled:opacity-40"
          >
            + ADD ITEM TO ORDER
          </button>
        </div>
      </div>

      {/* ── RIGHT — order summary ───────────────────────────────────── */}
      <div className="flex-[2] flex flex-col bg-bff-surface-2 md:border-l border-bff-border min-w-[280px] md:overflow-y-auto shrink-0">

        {/* Customer */}
        <div className="px-5 py-4 bg-white border-b border-bff-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-bff-accent/20 flex items-center justify-center text-bff-accent font-bold text-lg">
              {customer.firstName[0]}
            </div>
            <div>
              <div className="font-bold text-bff-text">{customer.firstName} {customer.lastName}</div>
              <div className="text-sm text-bff-muted">{customer.phone}</div>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-4">

          {/* Technician */}
          <div>
            <span className={sectionLabel}>Technician</span>
            <div className="flex gap-2">
              {['Sam', 'Kamal'].map(t => (
                <button
                  key={t}
                  onClick={() => setTechnician(t)}
                  className={`flex-1 py-2 rounded-xl border-2 text-sm font-bold uppercase tracking-wide transition-all
                    ${technician === t
                      ? 'border-bff-accent bg-bff-accent text-white'
                      : 'border-bff-border bg-white text-bff-text hover:bg-bff-surface-2'}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Location */}
          <div>
            <span className={sectionLabel}>Location</span>
            <div className="flex gap-2">
              {["Nick's", 'Novelty'].map(loc => (
                <button
                  key={loc}
                  onClick={() => setLocation_(loc)}
                  className={`flex-1 py-2 rounded-xl border-2 text-sm font-bold uppercase tracking-wide transition-all
                    ${location_ === loc
                      ? 'border-bff-accent bg-bff-accent text-white'
                      : 'border-bff-border bg-white text-bff-text hover:bg-bff-surface-2'}`}
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          {/* Ready Date */}
          <div>
            <span className={sectionLabel}>Ready Date</span>
            <DateInput
              value={readyDate}
              onChange={setReadyDate}
              className="w-full rounded-xl border border-bff-border px-4 py-2.5 bg-white outline-none focus:border-bff-accent text-sm"
            />
          </div>

          {/* Pieces */}
          <div>
            <span className={sectionLabel}>Pieces (PCS)</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPieces(p => Math.max(1, p - 1))}
                className="w-10 h-10 rounded-xl border-2 border-bff-border bg-white text-xl font-bold text-bff-muted hover:bg-bff-surface-2 flex items-center justify-center"
              >−</button>
              <div className="flex-1 text-center font-bold text-xl text-bff-text bg-white rounded-xl border border-bff-border py-2">
                {pieces}
              </div>
              <button
                onClick={() => setPieces(p => p + 1)}
                className="w-10 h-10 rounded-xl border-2 border-bff-accent bg-bff-accent text-white text-xl font-bold hover:bg-bff-accent/90 flex items-center justify-center"
              >+</button>
            </div>
          </div>

          {/* Items list */}
          <div>
            <span className={sectionLabel}>Items List</span>
            <div className={`rounded-xl border border-bff-border bg-white overflow-hidden ${items.length > 0 ? '' : ''}`}>
              {items.length === 0 ? (
                <p className="text-center text-bff-muted text-sm py-5 italic">No items added yet</p>
              ) : (
                <div className="divide-y divide-bff-border">
                  {items.map((item, i) => {
                    const svc = SERVICES.find(s => s.code === item.serviceCode);
                    return (
                      <div key={i} className="flex items-center gap-2 px-3 py-2.5">
                        <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black text-white shrink-0 ${svc?.color ?? 'bg-gray-400'}`}>
                          {item.serviceCode}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-bff-text truncate">{item.description}</div>
                          <div className="text-xs text-bff-muted">{[item.color, item.material, item.brand].filter(Boolean).join(' · ')}</div>
                        </div>
                        <div className="font-mono text-sm font-bold text-bff-text shrink-0">${item.price.toFixed(2)}</div>
                        <button
                          onClick={() => removeItem(i)}
                          className="w-6 h-6 rounded-full bg-red-50 text-red-400 hover:bg-red-100 hover:text-red-600 flex items-center justify-center text-sm shrink-0"
                        >×</button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Discount input */}
          <div>
            <span className={sectionLabel}>Discount</span>
            <div className="flex items-center gap-2">
              {/* Type toggle */}
              <div className="flex rounded-xl border border-bff-border overflow-hidden shrink-0">
                {(['$', '%'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => { setDiscountType(t); setDiscountValue(''); }}
                    className={`px-3 py-2 text-sm font-bold transition-colors
                      ${discountType === t
                        ? 'bg-bff-accent text-white'
                        : 'bg-white text-bff-muted hover:bg-bff-surface-2'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {/* Value input */}
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-bff-muted font-bold text-sm">
                  {discountType}
                </span>
                <TouchInput
                  type="number"
                  step="0.01"
                  min="0"
                  max={discountType === '%' ? 100 : subtotal}
                  value={discountValue}
                  onChange={e => setDiscountValue(e.target.value)}
                  placeholder="0.00"
                  label="Discount Amount"
                  className="w-full pl-7 pr-4 py-2 rounded-xl border border-bff-border bg-white outline-none focus:border-bff-accent font-mono text-sm font-bold"
                />
              </div>
              {discountValue && (
                <button
                  onClick={() => setDiscountValue('')}
                  className="w-8 h-8 rounded-xl bg-red-50 text-red-400 hover:bg-red-100 flex items-center justify-center text-sm shrink-0"
                >×</button>
              )}
            </div>
            {discountAmt > 0 && (
              <p className="text-xs text-bff-accent font-semibold mt-1.5">
                Saving ${discountAmt.toFixed(2)} on this order
              </p>
            )}
          </div>

          {/* Financial summary */}
          <div className="rounded-xl border border-bff-border bg-white p-4 flex flex-col gap-2">
            <div className="text-[11px] font-bold tracking-widest text-bff-muted uppercase mb-1">Financial Summary</div>
            <div className="flex justify-between text-sm text-bff-muted">
              <span>Subtotal</span>
              <span className="font-mono">${subtotal.toFixed(2)}</span>
            </div>
            {discountAmt > 0 && (
              <div className="flex justify-between text-sm text-green-600 font-semibold">
                <span>Discount {discountType === '%' ? `(${discountValue}%)` : ''}</span>
                <span className="font-mono">−${discountAmt.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm text-bff-muted">
              <span>Tax (13% HST)</span>
              <span className="font-mono">${tax.toFixed(2)}</span>
            </div>
            <div className="border-t border-bff-border mt-1 pt-2 flex justify-between text-base font-bold text-bff-text">
              <span>Total</span>
              <span className="font-mono">${total.toFixed(2)}</span>
            </div>
          </div>

        </div>

        {/* Action buttons */}
        <div className="px-5 py-4 border-t border-bff-border bg-white flex flex-col gap-2 shrink-0">
          {/* Ticket creation error */}
          {ticketError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 flex items-start gap-2"
            >
              <span className="shrink-0 mt-0.5">✕</span>
              <span className="flex-1">{ticketError}</span>
              <button
                onClick={() => setTicketError('')}
                className="ml-auto text-red-400 hover:text-red-600 font-bold shrink-0"
                aria-label="Dismiss error"
              >×</button>
            </div>
          )}
          <button
            onClick={handleRegisterClick}
            disabled={items.length === 0 || createTicket.isPending}
            className="btn-primary w-full py-3.5 font-bold text-base disabled:opacity-50"
          >
            {createTicket.isPending ? 'Saving…' : 'REGISTER ORDER'}
          </button>
          <button
            onClick={() => { if (currentUser) clearOrderDraft(currentUser.id); setLocation(`/pos?customerId=${customer.id}`); }}
            className="btn-secondary w-full py-2.5 text-sm border border-bff-border"
          >
            Cancel
          </button>
        </div>
      </div>

      {/* ── PAYMENT MODAL ────────────────────────────────────────────── */}
      {showPayModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-bff-nav/50 backdrop-blur-sm">
          <div className="card bg-white w-full max-w-md shadow-2xl rounded-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-bff-border bg-bff-surface-2">
              <h3 className="text-xl font-bold text-bff-text">💳 Payment at Registration</h3>
              <p className="text-sm text-bff-muted mt-0.5">Order total: <strong className="font-mono text-bff-text">${total.toFixed(2)}</strong></p>
            </div>

            <div className="px-6 py-5 flex flex-col gap-4">
              {/* Payment mode selector */}
              <div className="flex flex-col gap-2">
                {([
                  { mode: 'none',    icon: '📋', title: 'No Deposit',         sub: 'Register only — collect payment at pickup' },
                  { mode: 'deposit', icon: '💵', title: 'Partial Prepayment', sub: 'Take a deposit now' },
                  { mode: 'full',    icon: '✅', title: 'Pay in Full',        sub: `Collect full $${total.toFixed(2)} now` },
                ] as const).map(({ mode, icon, title, sub }) => (
                  <button
                    key={mode}
                    onClick={() => setPayMode(mode)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all
                      ${payMode === mode
                        ? 'border-bff-accent bg-bff-accent/10'
                        : 'border-bff-border bg-white hover:bg-bff-surface-2'}`}
                  >
                    <span className="text-2xl">{icon}</span>
                    <div>
                      <div className={`font-semibold text-sm ${payMode === mode ? 'text-bff-accent' : 'text-bff-text'}`}>{title}</div>
                      <div className="text-xs text-bff-muted">{sub}</div>
                    </div>
                    <div className={`ml-auto w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0
                      ${payMode === mode ? 'border-bff-accent bg-bff-accent' : 'border-bff-border'}`}>
                      {payMode === mode && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                  </button>
                ))}
              </div>

              {/* Deposit amount input */}
              {payMode === 'deposit' && (
                <div>
                  <label className="block text-sm font-semibold text-bff-muted mb-1.5">Deposit Amount</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-bff-muted">$</span>
                    <TouchInput
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={total}
                      placeholder="0.00"
                      value={depositStr}
                      onChange={e => setDepositStr(e.target.value)}
                      label="Deposit Amount"
                      className="w-full pl-7 pr-4 py-2.5 rounded-xl border border-bff-border bg-white outline-none focus:border-bff-accent font-mono text-lg font-bold"
                    />
                  </div>
                  {/* Quick deposit amounts */}
                  <div className="flex gap-2 mt-2">
                    {[5, 10, 20, 50].map(amt => (
                      <button
                        key={amt}
                        onClick={() => setDepositStr(String(amt.toFixed(2)))}
                        className="flex-1 py-1.5 rounded-lg bg-bff-surface-2 border border-bff-border text-sm font-semibold text-bff-text hover:bg-bff-accent/10 hover:border-bff-accent"
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Tender / payment method */}
              {payMode !== 'none' && (
                <div>
                  <label className="block text-sm font-semibold text-bff-muted mb-1.5">Payment Method</label>
                  <div className="grid grid-cols-3 gap-2">
                    {TENDER_TYPES.map(t => (
                      <button
                        key={t}
                        onClick={() => setTender(t)}
                        className={`py-2.5 px-2 rounded-xl border-2 text-xs font-bold uppercase tracking-wide transition-all
                          ${tender === t
                            ? 'border-bff-accent bg-bff-accent text-white'
                            : 'border-bff-border bg-white text-bff-text hover:bg-bff-surface-2'}`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-bff-border flex gap-3">
              <button
                onClick={() => setShowPayModal(false)}
                className="btn-secondary flex-1 py-3 border border-bff-border"
              >
                Back
              </button>
              <button
                onClick={handleConfirmRegister}
                disabled={
                  (payMode === 'deposit' && (!depositStr || parseFloat(depositStr) <= 0)) ||
                  createTicket.isPending
                }
                className="btn-primary flex-[2] py-3 font-bold disabled:opacity-50"
              >
                {createTicket.isPending ? 'Saving…' : 'Confirm & Register'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SUCCESS MODAL ───────────────────────────────────────────── */}
      {showPrintModal && !previewMode && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-bff-nav/40 backdrop-blur-sm">
          <div className="card p-8 flex flex-col items-center max-w-sm w-full shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-bff-success/20 text-bff-success flex items-center justify-center text-3xl mb-4">✓</div>
            <h2 className="text-2xl font-bold mb-1">Ticket Created!</h2>
            <div className="font-mono text-lg font-bold bg-bff-surface-2 px-6 py-3 rounded-xl border border-bff-border mb-2">
              #{newTicket?.ticketNo ?? newTicket?.id}
            </div>
            {paymentSucceeded && (
              <p className="text-sm text-bff-muted mb-2 text-center">
                {payMode === 'full' ? `Paid in full — $${paymentActualAmt.toFixed(2)}` : `Deposit — $${paymentActualAmt.toFixed(2)}`}
                {' '}via {tender}
              </p>
            )}
            {paymentError && (
              <div
                role="alert"
                className="w-full rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-800 mb-2 text-center"
              >
                ⚠️ {paymentError}
              </div>
            )}
            <div className="flex flex-col gap-3 w-full mt-4">
              <button
                onClick={() => setPreviewMode('receipt')}
                className="btn-primary w-full py-3.5 flex items-center justify-center gap-2"
              >
                🧾 Preview Receipt
              </button>
              <button
                onClick={() => setPreviewMode('label')}
                className="w-full py-3.5 rounded-xl border-2 border-bff-accent text-bff-accent font-bold hover:bg-bff-accent/10 transition-colors flex items-center justify-center gap-2"
              >
                🏷️ Preview Label
              </button>
              <button onClick={closePrintModal} className="btn-secondary w-full py-3 border border-bff-border text-sm">
                Done (skip printing)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── PREVIEW MODAL ───────────────────────────────────────────── */}
      {showPrintModal && previewMode && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-bff-nav/60 backdrop-blur-sm">
          <div className="w-full max-w-[780px] max-h-[calc(100dvh-1rem)] sm:max-h-[92dvh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
          {/* Toolbar */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 bg-white border-b border-bff-border shadow-sm shrink-0">
            <button
              onClick={() => setPreviewMode(null)}
              className="flex items-center gap-2 text-bff-muted hover:text-bff-text font-semibold transition-colors"
            >
              ← Back
            </button>
            <h3 className="font-bold text-bff-text text-sm sm:text-lg text-center">
              {previewMode === 'receipt' ? '🧾 Receipt Preview' : '🏷️ Label Preview'}
            </h3>
            <button
              onClick={printFromPreview}
              className="btn-primary px-3 sm:px-6 py-2 flex items-center gap-2 text-sm shrink-0"
            >
              <span className="hidden sm:inline">🖨️ Print</span>
              <span className="sm:hidden">🖨️</span>
            </button>
          </div>

          {/* Preview area */}
          <div className="flex-1 min-h-0 overflow-auto flex items-start justify-center p-4 sm:p-6 md:p-8 bg-bff-surface-2">
            <div className="bg-white shadow-2xl rounded-xl overflow-hidden border border-bff-border/50">
              {previewMode === 'receipt' ? (
                <div style={{ transform: 'scale(1.4)', transformOrigin: 'top center', marginBottom: '-20%' }}>
                  <ReceiptPrint ticket={newTicket} />
                </div>
              ) : (
                <div className="p-4 sm:p-6 md:p-8 flex flex-col items-center gap-4 sm:gap-6">
                  <div className="text-center">
                    <p className="text-xs text-bff-muted font-semibold uppercase tracking-wider">Two copies — printed side by side</p>
                    <p className="text-[11px] text-bff-muted mt-1">Preview shown at print proportions</p>
                  </div>
                  <div className="label-preview-frame relative shrink-0">
                    <div className="label-preview-scale absolute top-0 left-0">
                      <LabelPrint ticket={newTicket} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom bar */}
          <div className="px-4 sm:px-6 py-3 sm:py-4 bg-white border-t border-bff-border flex gap-3 shrink-0">
            <button onClick={closePrintModal} className="btn-secondary flex-1 py-3 border border-bff-border">
              Done
            </button>
            <button
              onClick={printFromPreview}
              className="btn-primary flex-[2] py-3 font-bold flex items-center justify-center gap-2"
            >
              🖨️ Print {previewMode === 'receipt' ? 'Receipt' : 'Label'}
            </button>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
