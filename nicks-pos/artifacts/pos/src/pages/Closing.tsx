import React, { useState } from 'react';
import { useLocation } from 'wouter';
import {
  useGetSalesSummary,
  useGetPaymentJournal,
  useListUsers,
  useCreateClosing,
  useGetClosing,
} from '@workspace/api-client-react';
import type { User } from '@workspace/api-client-react';
import { useStore } from '@/store';
import { CenteredModal } from '@/components/CenteredModal';
import { NumericKeypad } from '@/components/NumericKeypad';

// Coin and bill denominations for Canadian cash
const BILLS = [
  { label: '$100', value: 100 },
  { label: '$50',  value: 50  },
  { label: '$20',  value: 20  },
  { label: '$10',  value: 10  },
  { label: '$5',   value: 5   },
  { label: '$2',   value: 2   },
  { label: '$1',   value: 1   },
];
const COINS = [
  { label: '25¢', value: 0.25 },
  { label: '10¢', value: 0.10 },
  { label: '5¢',  value: 0.05 },
  { label: '1¢',  value: 0.01 },
];

function businessDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function CashRow({
  label, value, qty, onChange,
}: { label: string; value: number; qty: string; onChange: (v: string) => void }) {
  const subtotal = (parseFloat(qty) || 0) * value;
  return (
    <div className="grid grid-cols-4 gap-2 items-center py-1.5 border-b border-bff-border last:border-0">
      <span className="font-bold text-bff-text">{label}</span>
      <span className="text-bff-muted text-sm font-mono">${value.toFixed(2)}</span>
      <input
        type="number"
        min="0"
        step="1"
        value={qty}
        onChange={e => onChange(e.target.value)}
        placeholder="0"
        className="border border-bff-border rounded-lg px-3 py-1.5 text-right font-mono text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent w-full"
      />
      <span className="text-right font-mono font-bold text-bff-nav">
        ${subtotal.toFixed(2)}
      </span>
    </div>
  );
}

export default function Closing() {
  const [, setLocation] = useLocation();
  const { currentUser } = useStore();
  const today = businessDateKey();
  const { data: usersData = [], isLoading: loadingUsers } = useListUsers();
  const users = usersData as User[];
  const createClosingMutation = useCreateClosing();

  const { data: summary, isLoading: loadingSummary } = useGetSalesSummary(
    { dateFrom: today, dateTo: today },
  );
  const { data: journal = [], isLoading: loadingJournal } = useGetPaymentJournal(
    { dateFrom: today, dateTo: today },
  );

  // Check if already submitted today
  const { data: existingClosing } = useGetClosing(today);

  // Opening balance
  const [openingBalance, setOpeningBalance] = useState('200.00');

  // Cash count by denomination
  const [billQty, setBillQty] = useState<Record<number, string>>(
    Object.fromEntries(BILLS.map(b => [b.value, ''])),
  );
  const [coinQty, setCoinQty] = useState<Record<number, string>>(
    Object.fromEntries(COINS.map(c => [c.value, ''])),
  );

  // Check / other totals
  const [checkAmount, setCheckAmount] = useState('0.00');
  const [notes, setNotes] = useState('');

  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [serverClosingResult, setServerClosingResult] = useState<{ cashVariance: number; countedCash: number; expectedCash: number } | null>(null);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [managerId, setManagerId] = useState<number | null>(null);
  const [managerPin, setManagerPin] = useState('');
  const [pinError, setPinError] = useState('');

  // Compute totals from journal
  const cashSales = journal
    .filter(p => (p as any).method === 'cash')
    .reduce((s, p) => s + ((p as any).amount ?? 0), 0);
  const cardSales = journal
    .filter(p => (p as any).method === 'card')
    .reduce((s, p) => s + ((p as any).amount ?? 0), 0);
  const checkSales = journal
    .filter(p => (p as any).method === 'check')
    .reduce((s, p) => s + ((p as any).amount ?? 0), 0);

  const totalRevenue = summary?.totalRevenue ?? 0;

  const billTotal = BILLS.reduce((s, b) => s + (parseFloat(billQty[b.value]) || 0) * b.value, 0);
  const coinTotal = COINS.reduce((s, c) => s + (parseFloat(coinQty[c.value]) || 0) * c.value, 0);
  const countedCash = billTotal + coinTotal;
  const expectedCash = (parseFloat(openingBalance) || 0) + cashSales;
  const previewVariance = countedCash - expectedCash;

  const handlePrint = () => window.print();

  const managers = users.filter(user => user.role.toLowerCase() === 'manager');

  const openPinModal = () => {
    const currentManager = currentUser?.role?.toLowerCase() === 'manager'
      ? currentUser.id
      : null;
    setManagerId(currentManager ?? (managers.length === 1 ? managers[0].id : null));
    setManagerPin('');
    setPinError('');
    setSubmitError(null);
    setPinModalOpen(true);
  };

  const closePinModal = () => {
    if (createClosingMutation.isPending) return;
    setPinModalOpen(false);
    setManagerPin('');
    setPinError('');
  };

  const handlePinEnter = () => {
    if (!managerId) {
      setPinError('Select a manager to authorize the closing.');
      return;
    }
    if (managerPin.length < 4) {
      setPinError('Enter the manager PIN.');
      return;
    }

    setPinError('');

    // Build counts before clearing the PIN
    const billCounts = Object.fromEntries(
      BILLS.map(b => [String(b.value), billQty[b.value].trim() === '' ? 0 : Number(billQty[b.value])]),
    );
    const coinCounts = Object.fromEntries(
      COINS.map(c => [String(c.value), coinQty[c.value].trim() === '' ? 0 : Number(coinQty[c.value])]),
    );
    const counts = [...Object.values(billCounts), ...Object.values(coinCounts)];
    if (counts.some(count => !Number.isInteger(count) || count < 0)) {
      setPinError('Every denomination count must be a non-negative whole number.');
      return;
    }

    const parsedOpeningBalance = Number(openingBalance);
    const parsedCheckAmount = Number(checkAmount);
    if (!Number.isFinite(parsedOpeningBalance) || parsedOpeningBalance < 0) {
      setPinError('Opening balance must be zero or greater.');
      return;
    }
    if (!Number.isFinite(parsedCheckAmount) || parsedCheckAmount < 0) {
      setPinError('Counted checks must be zero or greater.');
      return;
    }

    // Single server round-trip: verifies manager PIN and persists record atomically.
    // The server derives countedCash, expectedCash, and cashVariance — we only send
    // authoritative inputs (denomination counts, openingBalance, countedCheck).
    createClosingMutation.mutate(
      {
        data: {
          businessDate: today,
          openingBalance: parsedOpeningBalance,
          billCounts,
          coinCounts,
          countedCheck: parsedCheckAmount,
          notes,
          managerId,
          managerPin,
        },
      },
      {
        onSuccess: (result) => {
          setPinModalOpen(false);
          setManagerPin('');
          // Store the server-authoritative result values for the success screen
          if (result) {
            setServerClosingResult({
              countedCash: (result as any).countedCash ?? countedCash,
              expectedCash: (result as any).expectedCash ?? expectedCash,
              cashVariance: (result as any).cashVariance ?? previewVariance,
            });
          }
          setSubmitted(true);
        },
        onError: (error) => {
          const status = (error as { status?: number }).status;
          const errMsg = (error as { data?: { error?: string } }).data?.error;

          if (status === 401 || status === 403) {
            // PIN wrong or not a manager → keep modal open, show in PIN area
            setPinError(
              errMsg ?? (status === 403
                ? 'Incorrect manager PIN or selected user is not a manager.'
                : 'Session expired. Please log in again.'),
            );
            setManagerPin('');
          } else if (status === 409) {
            // Duplicate date → close modal, show banner
            setPinModalOpen(false);
            setManagerPin('');
            setSubmitError(errMsg ?? 'A closing record already exists for today.');
          } else {
            // Network / server error → show in PIN area with retry available
            setPinError(errMsg ?? 'Failed to save. Please try again.');
            setManagerPin('');
          }
        },
      },
    );
  };

  if (submitted) {
    // Use server-authoritative values when available, fall back to local preview
    const finalVariance = serverClosingResult?.cashVariance ?? previewVariance;
    const finalCountedCash = serverClosingResult?.countedCash ?? countedCash;
    const finalExpectedCash = serverClosingResult?.expectedCash ?? expectedCash;
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-bff-surface-2 gap-6 p-8">
        <div className="text-6xl">✅</div>
        <h2 className="text-2xl font-bold text-bff-nav">Day-End Closing Complete</h2>
        <p className="text-bff-muted font-medium">
          {Math.abs(finalVariance) < 0.005
            ? 'Cash count balanced perfectly.'
            : finalVariance < 0
            ? `Shortage of $${Math.abs(finalVariance).toFixed(2)} recorded.`
            : `Surplus of $${finalVariance.toFixed(2)} recorded.`}
        </p>
        <div className="text-sm text-bff-muted font-mono space-y-1 text-center">
          <div>Counted: ${finalCountedCash.toFixed(2)} · Expected: ${finalExpectedCash.toFixed(2)}</div>
        </div>
        <div className="flex gap-4">
          <button onClick={handlePrint} className="btn-primary px-8 py-3">🖨️ Print Report</button>
          <button onClick={() => setLocation('/management')} className="btn-secondary px-8 py-3">Return to Management</button>
        </div>
      </div>
    );
  }

  // Already closed today (pre-existing record found before form submission)
  if (existingClosing) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-bff-surface-2 gap-6 p-8">
        <div className="text-6xl">📋</div>
        <h2 className="text-2xl font-bold text-bff-nav">Already Closed for {today}</h2>
        <p className="text-bff-muted font-medium">
          A day-end closing record was already submitted for today.
        </p>
        <button onClick={() => setLocation('/management')} className="btn-secondary px-8 py-3">Return to Management</button>
      </div>
    );
  }

  const isSaving = createClosingMutation.isPending;

  return (
    <div className="p-6 flex flex-col gap-5 h-full overflow-y-auto max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🔒</span>
          <div>
            <h1 className="text-2xl font-bold text-bff-text">Day-End Closing</h1>
            <p className="text-bff-muted text-sm font-medium">
              {new Date().toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              {currentUser ? ` · Closed by ${currentUser.name}` : ''}
            </p>
          </div>
        </div>
        <button onClick={() => setLocation('/management')} className="btn-secondary px-5 py-2 w-full sm:w-auto">✕ Cancel</button>
      </div>

      {submitError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 font-medium flex items-center justify-between gap-4">
          <span>⚠️ {submitError}</span>
          <button
            onClick={() => setSubmitError(null)}
            className="text-red-500 hover:text-red-700 font-bold text-lg leading-none"
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* LEFT — Cash Count */}
        <div className="flex flex-col gap-4">
          {/* Opening Balance */}
          <div className="card border border-bff-border p-5">
            <h3 className="section-header mb-4">Opening Balance</h3>
            <div className="flex items-center gap-3">
              <span className="text-bff-muted font-medium">Cash in Drawer at Open:</span>
              <div className="flex items-center border border-bff-border rounded-lg overflow-hidden flex-1">
                <span className="px-3 py-2 bg-bff-surface-2 text-bff-muted font-bold border-r border-bff-border">$</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={openingBalance}
                  onChange={e => setOpeningBalance(e.target.value)}
                  className="flex-1 px-3 py-2 font-mono text-right focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Bills */}
          <div className="card border border-bff-border p-5">
            <h3 className="section-header mb-3">Bills Counted</h3>
            <div className="grid grid-cols-4 gap-2 mb-2 text-xs font-bold text-bff-muted uppercase tracking-wide">
              <span>Denomination</span><span>Value</span><span className="text-right">Count</span><span className="text-right">Subtotal</span>
            </div>
            {BILLS.map(b => (
              <CashRow
                key={b.value}
                label={b.label}
                value={b.value}
                qty={billQty[b.value]}
                onChange={v => setBillQty(prev => ({ ...prev, [b.value]: v }))}
              />
            ))}
            <div className="flex justify-between pt-3 font-bold text-bff-nav">
              <span>Bills Total</span>
              <span className="font-mono">${billTotal.toFixed(2)}</span>
            </div>
          </div>

          {/* Coins */}
          <div className="card border border-bff-border p-5">
            <h3 className="section-header mb-3">Coins Counted</h3>
            <div className="grid grid-cols-4 gap-2 mb-2 text-xs font-bold text-bff-muted uppercase tracking-wide">
              <span>Denomination</span><span>Value</span><span className="text-right">Count</span><span className="text-right">Subtotal</span>
            </div>
            {COINS.map(c => (
              <CashRow
                key={c.value}
                label={c.label}
                value={c.value}
                qty={coinQty[c.value]}
                onChange={v => setCoinQty(prev => ({ ...prev, [c.value]: v }))}
              />
            ))}
            <div className="flex justify-between pt-3 font-bold text-bff-nav">
              <span>Coins Total</span>
              <span className="font-mono">${coinTotal.toFixed(2)}</span>
            </div>
          </div>

          {/* Check */}
          <div className="card border border-bff-border p-5">
            <h3 className="section-header mb-3">Checks Received</h3>
            <div className="flex items-center gap-3">
              <span className="text-bff-muted font-medium">Check Total:</span>
              <div className="flex items-center border border-bff-border rounded-lg overflow-hidden flex-1">
                <span className="px-3 py-2 bg-bff-surface-2 text-bff-muted font-bold border-r border-bff-border">$</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={checkAmount}
                  onChange={e => setCheckAmount(e.target.value)}
                  className="flex-1 px-3 py-2 font-mono text-right focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="card border border-bff-border p-5">
            <h3 className="section-header mb-3">Notes</h3>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Any discrepancies or notes for this closing..."
              className="w-full border border-bff-border rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent resize-none"
              rows={3}
            />
          </div>
        </div>

        {/* RIGHT — Summary */}
        <div className="flex flex-col gap-4">
          {/* System Totals */}
          <div className="card border border-bff-border p-5">
            <h3 className="section-header mb-4">System Sales ({today})</h3>
            {loadingSummary || loadingJournal ? (
              <div className="text-bff-muted font-medium text-center py-6">Loading...</div>
            ) : (
              <div className="flex flex-col gap-0">
                {[
                  ['Total Tickets', summary?.totalTickets ?? 0, false],
                  ['Total Revenue', `$${totalRevenue.toFixed(2)}`, false],
                  ['— Cash Sales', `$${cashSales.toFixed(2)}`, false],
                  ['— Card Sales', `$${cardSales.toFixed(2)}`, false],
                  ['— Check Sales', `$${checkSales.toFixed(2)}`, false],
                ].map(([label, val]) => (
                  <div key={label as string} className="flex justify-between py-2.5 border-b border-bff-border last:border-0">
                    <span className="text-bff-muted font-medium">{label as string}</span>
                    <span className="font-bold font-mono text-bff-text">{String(val)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cash Reconciliation */}
          <div className="card border border-bff-border p-5">
            <h3 className="section-header mb-4">Cash Reconciliation</h3>
            <div className="flex flex-col gap-0">
              {[
                ['Opening Balance', `$${(parseFloat(openingBalance) || 0).toFixed(2)}`],
                ['+ Cash Sales (System)', `$${cashSales.toFixed(2)}`],
                ['= Expected in Drawer', `$${expectedCash.toFixed(2)}`],
                ['Cash Counted', `$${countedCash.toFixed(2)}`],
              ].map(([label, val]) => (
                <div key={label} className="flex justify-between py-2.5 border-b border-bff-border last:border-0">
                  <span className="text-bff-muted font-medium">{label}</span>
                  <span className="font-bold font-mono text-bff-text">{val}</span>
                </div>
              ))}
            </div>

            {/* Shortage/Surplus */}
            <div className={`mt-4 rounded-xl p-4 flex justify-between items-center font-bold text-lg ${
              Math.abs(previewVariance) < 0.005
                ? 'bg-green-50 border border-green-200 text-green-700'
                : previewVariance < 0
                ? 'bg-red-50 border border-red-200 text-red-700'
                : 'bg-yellow-50 border border-yellow-200 text-yellow-700'
            }`}>
              <span>
                {Math.abs(previewVariance) < 0.005 ? '✅ Balanced' : previewVariance < 0 ? '⚠️ Shortage' : '💰 Surplus'}
              </span>
              <span className="font-mono text-2xl">
                {Math.abs(previewVariance) < 0.005 ? '$0.00' : `$${Math.abs(previewVariance).toFixed(2)}`}
              </span>
            </div>
          </div>

          {/* Checks Reconciliation */}
          <div className="card border border-bff-border p-5">
            <h3 className="section-header mb-4">Check Reconciliation</h3>
            <div className="flex flex-col gap-0">
              {[
                ['System Check Sales', `$${checkSales.toFixed(2)}`],
                ['Checks Counted', `$${(parseFloat(checkAmount) || 0).toFixed(2)}`],
              ].map(([label, val]) => (
                <div key={label} className="flex justify-between py-2.5 border-b border-bff-border last:border-0">
                  <span className="text-bff-muted font-medium">{label}</span>
                  <span className="font-bold font-mono text-bff-text">{val}</span>
                </div>
              ))}
              {(() => {
                const diff = checkSales - (parseFloat(checkAmount) || 0);
                return (
                  <div className={`mt-3 rounded-lg p-3 flex justify-between font-bold ${
                    Math.abs(diff) < 0.005
                      ? 'bg-green-50 text-green-700'
                      : 'bg-red-50 text-red-700'
                  }`}>
                    <span>{Math.abs(diff) < 0.005 ? '✅ Balanced' : diff > 0 ? '⚠️ Short' : '💰 Over'}</span>
                    <span className="font-mono">${Math.abs(diff).toFixed(2)}</span>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Submit */}
          <button
            onClick={openPinModal}
            disabled={isSaving}
            className="btn-primary py-4 text-lg font-bold rounded-xl shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSaving ? '⏳ Saving…' : '🔒 Submit Day-End Closing'}
          </button>
          <button
            onClick={handlePrint}
            className="btn-secondary py-3 font-medium"
          >
            🖨️ Print Preview
          </button>
        </div>
      </div>

      <CenteredModal
        isOpen={pinModalOpen}
        onClose={closePinModal}
        title="Manager Authorization"
        width="max-w-sm"
      >
        <div className="flex flex-col items-center gap-4 p-1">
          <p className="text-bff-muted text-sm text-center">
            A manager must enter their PIN to submit the day-end closing.
          </p>

          {loadingUsers ? (
            <p className="text-bff-muted text-sm font-medium text-center">
              Loading manager accounts...
            </p>
          ) : managers.length === 0 ? (
            <p className="text-bff-danger text-sm font-medium text-center">
              No manager account is available to authorize this closing.
            </p>
          ) : managers.length > 1 ? (
            <div className="flex flex-col gap-2 w-full">
              <p className="text-xs text-bff-muted font-semibold uppercase tracking-wide">
                Select manager
              </p>
              {managers.map(manager => (
                <button
                  key={manager.id}
                  type="button"
                  onClick={() => {
                    setManagerId(manager.id);
                    setManagerPin('');
                    setPinError('');
                  }}
                  className={`rounded-xl border px-4 py-2.5 text-left font-semibold transition-colors ${
                    managerId === manager.id
                      ? 'bg-bff-nav text-white border-bff-nav'
                      : 'border-bff-border text-bff-text hover:border-bff-accent hover:bg-bff-surface-2'
                  }`}
                >
                  {manager.name}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-bff-text font-semibold">{managers[0]?.name}</p>
          )}

          <div className="bg-bff-surface-2 rounded-xl px-6 py-3 text-2xl tracking-[0.5rem] font-bold text-bff-text min-w-[10rem] text-center border border-bff-border">
            {managerPin.replace(/./g, '●') || <span className="text-bff-border">····</span>}
          </div>
          {pinError && <p className="text-bff-danger text-sm font-medium text-center">{pinError}</p>}
          {isSaving && (
            <p className="text-bff-accent-dark text-sm font-bold text-center">
              Verifying PIN &amp; saving…
            </p>
          )}
          <div className={`w-full ${managerId && !isSaving ? '' : 'opacity-40 pointer-events-none'}`}>
            <NumericKeypad
              value={managerPin}
              onChange={value => {
                setPinError('');
                setManagerPin(value);
              }}
              onEnter={handlePinEnter}
            />
          </div>
        </div>
      </CenteredModal>
    </div>
  );
}
