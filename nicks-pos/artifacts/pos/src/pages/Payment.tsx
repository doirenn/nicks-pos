import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetTicket,
  useListTicketPayments,
  useCreatePayment,
  useRemovePayment,
  getGetTicketQueryKey,
  getListTicketsQueryKey,
  getListTicketPaymentsQueryKey,
  Payment as PaymentRecord,
} from '@workspace/api-client-react';
import { NumericKeypad } from '@/components/NumericKeypad';
import { q } from '@/lib/queryEnabled';

const TENDER_TYPES = ['Cash', 'Credit Card', 'Check', 'Store Card', 'On Account'] as const;
const QUICK_AMOUNTS = [35, 40, 50, 100];

export default function Payment() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const searchParams = new URLSearchParams(window.location.search);
  const ticketId = Number(searchParams.get('ticketId'));
  const changeMode = searchParams.get('change') === '1';

  const { data: ticket, isLoading } = useGetTicket(ticketId, { query: q({ enabled: !!ticketId }) });
  const { data: payments = [] } = useListTicketPayments(ticketId, { query: q({ enabled: !!ticketId }) });

  const [tender, setTender] = useState<string>('Cash');
  const [amountStr, setAmountStr] = useState('');
  const [reference, setReference] = useState('');
  const [showHistory, setShowHistory] = useState(changeMode);

  // Modals
  const [changeDue, setChangeDue] = useState<number | null>(null);
  const [confirmPartial, setConfirmPartial] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PaymentRecord | null>(null);
  const [confirmStoreCredit, setConfirmStoreCredit] = useState<PaymentRecord | null>(null);
  const [notice, setNotice] = useState('');

  const createPayment = useCreatePayment();
  const removePayment = useRemovePayment();

  const balance = ticket?.balance ?? 0;
  // Cents-style entry: digits shift in from the right ("3555" -> 35.55)
  const amount = amountStr ? parseInt(amountStr, 10) / 100 : 0;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: getGetTicketQueryKey(ticketId) });
    queryClient.invalidateQueries({ queryKey: getListTicketPaymentsQueryKey(ticketId) });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
  };

  const recordPayment = (payAmount: number, changeAmount?: number) => {
    createPayment.mutate(
      { ticketId, data: { amount: payAmount, type: tender, reference: reference || undefined } },
      {
        onSuccess: () => {
          invalidateAll();
          setAmountStr('');
          setReference('');
          if (changeAmount && changeAmount > 0) {
            setChangeDue(changeAmount);
          } else {
            setNotice(payAmount >= balance ? 'Payment complete. Ticket picked up.' : 'Partial payment recorded.');
          }
        },
        onError: () => setNotice('Failed to record payment. Please try again.'),
      }
    );
  };

  const handleApply = () => {
    if (!ticket || amount <= 0) return;
    if (amount > balance) {
      // Overpaid: record the balance, give change
      recordPayment(balance, amount - balance);
    } else if (amount < balance) {
      setConfirmPartial(amount);
    } else {
      recordPayment(amount);
    }
  };

  const handleDelete = (storeCredit: boolean) => {
    if (!confirmStoreCredit) return;
    removePayment.mutate(
      { id: confirmStoreCredit.id, data: { storeCredit } },
      {
        onSuccess: () => {
          invalidateAll();
          setNotice(storeCredit ? 'Payment deleted and stored as Store Credit.' : 'Payment deleted.');
        },
        onError: () => setNotice('Failed to delete payment.'),
        onSettled: () => setConfirmStoreCredit(null),
      }
    );
  };

  if (isLoading || !ticket) {
    return (
      <div className="h-full flex items-center justify-center text-bff-muted font-medium">
        {isLoading ? 'Loading ticket...' : 'Ticket not found.'}
      </div>
    );
  }

  const tenderLabel = payments.length > 1 ? 'Multiple Payments' : payments[0]?.type ?? tender;
  const isPaid = balance <= 0;
  const paymentRemovalBlocked = ticket.status === 'closed' || ticket.status === 'void';

  return (
    <div className="flex flex-col lg:flex-row h-full bg-white overflow-y-auto lg:overflow-hidden">
      {/* LEFT: Ticket summary + payment history */}
      <div className="flex-[3] flex flex-col lg:border-r border-b lg:border-b-0 border-bff-border bg-white shrink-0 lg:min-h-0 lg:shrink lg:overflow-y-auto">
        <div className="p-4 md:p-6 border-b border-bff-border bg-bff-surface-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
          <div>
            <h1 className="text-2xl font-bold text-bff-text">{changeMode ? 'Change Payment' : 'Payment'}</h1>
            <div className="text-sm font-medium text-bff-muted mt-1">
              Ticket <span className="font-mono font-bold">{ticket.ticketNo}</span>
              {ticket.customer && <> · {ticket.customer.firstName} {ticket.customer.lastName}</>}
            </div>
          </div>
          <button onClick={() => setLocation('/pos')} className="btn-secondary border border-bff-border px-6 w-full sm:w-auto">
            Back to POS
          </button>
        </div>

        <div className="p-4 md:p-6 flex-1 lg:overflow-y-auto">
          {changeMode && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="change-payment-banner">
              Change Payment: remove the incorrect tender below, then record the correct one.
            </div>
          )}
          {/* Totals card */}
          <div className="card p-4 md:p-6 border border-bff-border mb-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <div>
                <div className="text-sm font-semibold text-bff-muted uppercase tracking-wider mb-1">Total</div>
                <div className="text-2xl font-bold text-bff-text">${ticket.total.toFixed(2)}</div>
              </div>
              <div>
                <div className="text-sm font-semibold text-bff-muted uppercase tracking-wider mb-1">Paid</div>
                <div className="text-2xl font-bold text-bff-success">${ticket.paid.toFixed(2)}</div>
              </div>
              <div>
                <div className="text-sm font-semibold text-bff-muted uppercase tracking-wider mb-1">Unpicked Up</div>
                <div className={`text-2xl font-bold ${isPaid ? 'text-bff-success' : 'text-bff-danger'}`}>${balance.toFixed(2)}</div>
              </div>
              <div>
                <div className="text-sm font-semibold text-bff-muted uppercase tracking-wider mb-1">Tender</div>
                <div className="text-lg font-bold text-bff-text mt-1">{payments.length > 0 ? tenderLabel : '—'}</div>
              </div>
            </div>
            {isPaid && (
              <div className="mt-4 text-center font-bold text-bff-success bg-bff-success/10 rounded-lg p-3">
                Ticket fully paid — ready for pickup.
              </div>
            )}
          </div>

          {/* Items */}
          <div className="card border border-bff-border mb-6">
            <div className="p-4 border-b border-bff-border section-header">Items ({ticket.pieces} pieces)</div>
            <div className="divide-y divide-bff-border">
              {(ticket.items ?? []).map(item => (
                <div key={item.id} className="p-4 flex justify-between items-center text-sm">
                  <div>
                    <span className="font-bold text-bff-text">{item.description}</span>
                    <span className="text-bff-muted font-medium ml-2">
                      {[item.color, item.material, item.brand].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <span className="font-bold">${item.price.toFixed(2)}</span>
                </div>
              ))}
              {(!ticket.items || ticket.items.length === 0) && (
                <div className="p-4 text-bff-muted font-medium italic text-sm">No line items.</div>
              )}
            </div>
          </div>

          {/* Payment history */}
          <div className="card border border-bff-border">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="w-full p-4 flex justify-between items-center section-header hover:bg-bff-surface-2 transition-colors rounded-t-xl"
            >
              <span>Payment History ({payments.length})</span>
              <span className="text-bff-muted">{showHistory ? '▲' : '▼'}</span>
            </button>
            {showHistory && (
              <div className="divide-y divide-bff-border border-t border-bff-border">
                {paymentRemovalBlocked && payments.length > 0 && (
                  <div className="p-3 text-sm font-medium text-bff-muted bg-bff-surface-2">
                    {ticket.status === 'closed'
                      ? 'A manager must reopen this ticket to Ready before a payment can be removed.'
                      : 'Payments cannot be removed from a voided ticket.'}
                  </div>
                )}
                {payments.length === 0 && (
                  <div className="p-4 text-bff-muted font-medium italic text-sm">No payments recorded.</div>
                )}
                {payments.map(p => (
                  <div key={p.id} className="p-4 flex justify-between items-center text-sm">
                    <div>
                      <div className="font-bold text-bff-text">
                        ${p.amount.toFixed(2)} · {p.type}
                        {p.reference && <span className="text-bff-muted font-medium"> / {p.reference}</span>}
                      </div>
                      <div className="text-bff-muted font-medium mt-0.5">
                        {new Date(p.createdAt).toLocaleString('en-US')}
                      </div>
                    </div>
                    <button
                      onClick={() => setDeleteTarget(p)}
                      className="text-bff-danger font-bold hover:underline disabled:text-bff-muted disabled:no-underline disabled:cursor-not-allowed"
                      disabled={removePayment.isPending || paymentRemovalBlocked}
                      title={paymentRemovalBlocked ? 'Reopen the ticket before removing payments.' : undefined}
                    >
                      Delete This Payment
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: Tender + keypad */}
      <div className="flex-[2] bg-bff-sidebar flex flex-col p-4 md:p-6 gap-5 shrink-0 lg:min-h-0 lg:shrink lg:overflow-y-auto">
        <h2 className="section-header">Tender</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {TENDER_TYPES.map(t => {
            const disabled = t === 'On Account';
            return (
              <button
                key={t}
                onClick={() => !disabled && setTender(t)}
                disabled={disabled}
                className={`h-14 rounded-xl font-bold border transition-all
                  ${disabled
                    ? 'bg-bff-surface-2 text-bff-muted/50 border-bff-border cursor-not-allowed'
                    : tender === t
                      ? 'bg-bff-nav text-white border-bff-nav shadow-md'
                      : 'bg-white text-bff-text border-bff-border hover:border-bff-nav'
                  }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        <div>
          <div className="text-sm font-semibold text-bff-muted uppercase tracking-wider mb-2">Amount</div>
          <div className="bg-white rounded-xl border border-bff-border p-4 text-right text-4xl font-bold font-mono text-bff-text">
            ${amount.toFixed(2)}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2.5">
          {QUICK_AMOUNTS.map(q => (
            <button
              key={q}
              onClick={() => setAmountStr((q * 100).toString())}
              className="h-12 rounded-xl font-bold bg-white border border-bff-border text-bff-text hover:border-bff-accent hover:bg-bff-accent/10 transition-all"
            >
              ${q}
            </button>
          ))}
        </div>

        <NumericKeypad value={amountStr} onChange={setAmountStr} onEnter={handleApply} />

        {(tender === 'Credit Card' || tender === 'Check') && (
          <input
            type="text"
            placeholder={tender === 'Check' ? 'Check no. (optional)' : 'Card no. last 4 (optional)'}
            value={reference}
            onChange={e => setReference(e.target.value)}
            className="rounded-xl border border-bff-border px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-bff-accent"
          />
        )}

        <button
          onClick={handleApply}
          disabled={amount <= 0 || isPaid || createPayment.isPending}
          className={`btn-accent h-16 text-xl ${amount <= 0 || isPaid || createPayment.isPending ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          {createPayment.isPending ? 'Applying...' : 'Apply'}
        </button>
      </div>

      {/* Change Due modal */}
      {changeDue !== null && (
        <Modal>
          <h2 className="text-2xl font-bold text-bff-text mb-2 text-center">Change Due</h2>
          <div className="text-5xl font-bold text-bff-success text-center my-6 font-mono">
            ${changeDue.toFixed(2)}
          </div>
          <button onClick={() => { setChangeDue(null); setNotice('Payment complete. Ticket picked up.'); }} className="btn-primary w-full h-14 text-lg">
            OK
          </button>
        </Modal>
      )}

      {/* Partial payment confirmation */}
      {confirmPartial !== null && (
        <Modal>
          <p className="text-lg font-medium text-bff-text text-center mb-6">
            The payment is less than the ticket amount due.<br />Do you still want to continue?
          </p>
          <div className="flex gap-3">
            <button onClick={() => setConfirmPartial(null)} className="btn-secondary flex-1 h-14 border border-bff-border">No</button>
            <button
              onClick={() => { const amt = confirmPartial; setConfirmPartial(null); recordPayment(amt); }}
              className="btn-primary flex-1 h-14"
            >
              OK
            </button>
          </div>
        </Modal>
      )}

      {/* Delete confirmation #1 */}
      {deleteTarget && (
        <Modal>
          <p className="text-lg font-medium text-bff-text text-center mb-6">
            Are you sure you would like to delete this payment?
          </p>
          <div className="flex gap-3">
            <button onClick={() => setDeleteTarget(null)} className="btn-secondary flex-1 h-14 border border-bff-border">No</button>
            <button
              onClick={() => { setConfirmStoreCredit(deleteTarget); setDeleteTarget(null); }}
              className="btn-primary flex-1 h-14"
            >
              Yes
            </button>
          </div>
        </Modal>
      )}

      {/* Delete confirmation #2: store credit */}
      {confirmStoreCredit && (
        <Modal>
          <p className="text-lg font-medium text-bff-text text-center mb-6">
            Do you want to store this payment under Store Credit?
          </p>
          <div className="flex gap-3">
            <button onClick={() => handleDelete(false)} className="btn-secondary flex-1 h-14 border border-bff-border" disabled={removePayment.isPending}>No</button>
            <button onClick={() => handleDelete(true)} className="btn-primary flex-1 h-14" disabled={removePayment.isPending}>Yes</button>
          </div>
        </Modal>
      )}

      {/* Notice toast/modal */}
      {notice && (
        <Modal>
          <p className="text-lg font-bold text-bff-text text-center mb-6">{notice}</p>
          <button onClick={() => setNotice('')} className="btn-primary w-full h-14">OK</button>
        </Modal>
      )}
    </div>
  );
}

function Modal({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 bg-bff-nav/20 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="card p-8 w-full max-w-md shadow-2xl">{children}</div>
    </div>
  );
}
