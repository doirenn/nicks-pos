import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { useListPettyCash, useCreatePettyCash, useListUsers } from '@workspace/api-client-react';
import { useStore } from '@/store';

export default function PettyCash() {
  const [, setLocation] = useLocation();
  const { currentUser } = useStore();

  const { data: entries = [], isLoading, refetch } = useListPettyCash();
  const { data: staff = [] } = useListUsers();
  const { mutateAsync: createEntry } = useCreatePettyCash();

  const [showForm, setShowForm] = useState(false);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<number | ''>(currentUser?.id ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [filterDate, setFilterDate] = useState('');

  const filtered = filterDate
    ? entries.filter(e => e.createdAt.startsWith(filterDate))
    : entries;

  const total = filtered.reduce((s, e) => s + (e.amount ?? 0), 0);

  const handleAdd = async () => {
    setError('');
    const amt = parseFloat(amount);
    if (!description.trim()) { setError('Description is required.'); return; }
    if (isNaN(amt) || amt <= 0) { setError('Enter a valid positive amount.'); return; }

    setSubmitting(true);
    try {
      await createEntry({
        data: {
          description: description.trim(),
          amount: amt,
          userId: selectedUserId !== '' ? selectedUserId : undefined,
        },
      });
      setDescription('');
      setAmount('');
      setShowForm(false);
      refetch();
    } catch {
      setError('Failed to save entry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-3 sm:p-6 flex flex-col gap-4 sm:gap-5 h-full max-w-4xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-3xl">💵</span>
          <h1 className="text-2xl font-bold text-bff-text">Petty Cash</h1>
        </div>
        <div className="flex flex-wrap gap-3 w-full sm:w-auto">
          <button onClick={() => setLocation('/management')} className="btn-secondary px-5 py-2 flex-1 sm:flex-none">← Management</button>
          <button onClick={() => setShowForm(v => !v)} className="btn-primary px-5 py-2 flex-1 sm:flex-none">+ Add Entry</button>
        </div>
      </div>

      {/* Add Form */}
      {showForm && (
        <div className="card border border-bff-border p-5 flex flex-col gap-4">
          <h3 className="section-header">New Petty Cash Entry</h3>
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm font-medium">{error}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-bold text-bff-muted uppercase tracking-wide">Description *</label>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="e.g. Cleaning supplies, Postage"
                className="border border-bff-border rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-bff-accent"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-bold text-bff-muted uppercase tracking-wide">Amount ($) *</label>
              <div className="flex items-center border border-bff-border rounded-lg overflow-hidden">
                <span className="px-3 py-2.5 bg-bff-surface-2 text-bff-muted font-bold border-r border-bff-border">$</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="flex-1 px-3 py-2.5 font-mono focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-bold text-bff-muted uppercase tracking-wide">Staff Member</label>
              <select
                value={selectedUserId}
                onChange={e => setSelectedUserId(e.target.value === '' ? '' : Number(e.target.value))}
                className="border border-bff-border rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-bff-accent bg-white"
              >
                <option value="">— Select Staff —</option>
                {staff.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-3 justify-end">
            <button onClick={() => { setShowForm(false); setError(''); }} className="btn-secondary px-6 py-2">Cancel</button>
            <button onClick={handleAdd} disabled={submitting} className="btn-primary px-8 py-2">
              {submitting ? 'Saving…' : 'Save Entry'}
            </button>
          </div>
        </div>
      )}

      {/* Filter + Summary bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-bold text-bff-muted">Filter by Date:</label>
          <input
            type="date"
            value={filterDate}
            onChange={e => setFilterDate(e.target.value)}
            className="border border-bff-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent"
          />
          {filterDate && (
            <button onClick={() => setFilterDate('')} className="text-xs text-bff-accent font-bold hover:underline">Clear</button>
          )}
        </div>
        <div className="bg-bff-nav text-white rounded-xl px-5 py-2.5 font-bold flex items-center gap-3">
          <span className="text-sm opacity-75">{filterDate ? `Total for ${filterDate}` : 'All-Time Total'}</span>
          <span className="text-xl font-mono">${total.toFixed(2)}</span>
        </div>
      </div>

      {/* Entries Table */}
      <div className="card border border-bff-border flex-1 overflow-hidden flex flex-col">
        <div className="overflow-x-auto flex-1 flex flex-col">
          <div className="min-w-[600px] flex-1 flex flex-col">
            <div className="grid grid-cols-5 gap-3 px-5 py-3 bg-bff-surface-2 border-b border-bff-border text-xs font-bold text-bff-muted uppercase tracking-wide">
              <span className="col-span-2">Description</span>
              <span>Staff</span>
              <span>Date</span>
              <span className="text-right">Amount</span>
            </div>

            <div className="overflow-y-auto flex-1">
              {isLoading ? (
                <div className="text-center text-bff-muted font-medium py-12">Loading entries…</div>
              ) : filtered.length === 0 ? (
                <div className="text-center text-bff-muted font-medium py-12">
                  {filterDate ? 'No entries for this date.' : 'No petty cash entries yet. Click "+ Add Entry" to record one.'}
                </div>
              ) : (
                filtered.map((entry, i) => (
                  <div
                    key={entry.id}
                    className={`grid grid-cols-5 gap-3 px-5 py-3.5 border-b border-bff-border last:border-0 items-center ${i % 2 === 0 ? 'bg-white' : 'bg-bff-surface-2'}`}
                  >
                    <span className="col-span-2 font-medium text-bff-text">{entry.description}</span>
                    <span className="text-bff-muted text-sm">{entry.userName ?? '—'}</span>
                    <span className="text-bff-muted text-sm font-mono">
                      {new Date(entry.createdAt).toLocaleDateString('en-CA')}
                    </span>
                    <span className="text-right font-bold font-mono text-bff-nav">${entry.amount.toFixed(2)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer total */}
        {filtered.length > 0 && (
          <div className="px-5 py-3.5 border-t border-bff-border bg-bff-surface-2 flex justify-between font-bold">
            <span className="text-bff-text">{filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}</span>
            <span className="font-mono text-bff-nav">${total.toFixed(2)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
