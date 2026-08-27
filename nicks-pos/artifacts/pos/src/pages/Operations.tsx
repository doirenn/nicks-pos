import React, { useState, useEffect, useRef } from 'react';
import { useListTickets, useListSalesItems, useUpdateSalesItem, getListSalesItemsQueryKey } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { CenteredModal } from '@/components/CenteredModal';
import type { SalesItem } from '@workspace/api-client-react';
import { q } from '@/lib/queryEnabled';

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function Operations() {
  const [activeTab, setActiveTab] = useState<'WIP' | 'History' | 'Stock' | 'LowStock'>('WIP');
  const [wipFilter, setWipFilter] = useState<'TODAY' | 'TOMORROW' | 'ALL'>('ALL');
  const [editingItem, setEditingItem] = useState<SalesItem | null>(null);
  const [stockInput, setStockInput] = useState('');
  const [updateError, setUpdateError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: wipTickets = [], isLoading: isLoadingWip } = useListTickets(
    { status: 'open' },
    { query: q({ enabled: activeTab === 'WIP' }) }
  );

  const { data: historyTickets = [], isLoading: isLoadingHist } = useListTickets(
    { status: 'closed' },
    { query: q({ enabled: activeTab === 'History' }) }
  );

  const { data: stockItems = [], isLoading: isLoadingStock } = useListSalesItems(
    {},
    { query: q({ enabled: activeTab === 'Stock' || activeTab === 'LowStock' }) }
  );

  const updateSalesItem = useUpdateSalesItem();

  const filteredWip = wipTickets.filter(t => {
    if (wipFilter === 'ALL') return true;
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    if (wipFilter === 'TODAY') return t.readyDate === localDateKey(today);
    if (wipFilter === 'TOMORROW') return t.readyDate === localDateKey(tomorrow);
    return true;
  });

  const tabs = [
    { id: 'WIP', label: 'Work In Progress', icon: '⏳' },
    { id: 'History', label: 'Sales History', icon: '📊' },
    { id: 'Stock', label: 'Update Stock', icon: '📦' },
    { id: 'LowStock', label: 'Low Stock Alerts', icon: '⚠️' }
  ] as const;

  // Focus input when modal opens
  useEffect(() => {
    if (editingItem) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [editingItem]);

  const openEditModal = (item: SalesItem) => {
    setEditingItem(item);
    setStockInput(String(item.stock));
    setUpdateError('');
  };

  const closeEditModal = () => {
    setEditingItem(null);
    setStockInput('');
    setUpdateError('');
    updateSalesItem.reset();
  };

  const handleSaveStock = () => {
    if (!editingItem) return;
    const newStock = Number(stockInput);
    if (!Number.isInteger(newStock) || newStock < 0) {
      setUpdateError('Stock must be a non-negative whole number (no decimals).');
      return;
    }
    setUpdateError('');
    updateSalesItem.mutate(
      { id: editingItem.id, data: { stock: newStock } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSalesItemsQueryKey() });
          closeEditModal();
        },
        onError: (err: unknown) => {
          const msg =
            err && typeof err === 'object' && 'data' in err
              ? (err as { data?: { error?: string } }).data?.error
              : undefined;
          setUpdateError(msg ?? 'Failed to update stock. Please try again.');
        },
      }
    );
  };

  const handleStockKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSaveStock();
    if (e.key === 'Escape') closeEditModal();
  };

  return (
    <div className="p-3 sm:p-6 flex flex-col gap-4 sm:gap-6 h-full">
      {/* Tab Row */}
      <div className="flex flex-wrap gap-2 md:gap-3 shrink-0">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pill-tab text-base px-4 md:px-6 py-2 md:py-3 flex items-center gap-2 border shadow-sm transition-all flex-1 md:flex-none justify-center ${
              activeTab === tab.id
                ? 'bg-bff-nav text-white border-transparent'
                : 'bg-white border-bff-border text-bff-muted hover:text-bff-text hover:border-bff-accent'
            }`}
          >
            <span>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="card flex-1 overflow-hidden border border-bff-border flex flex-col">
        <div className="p-3 sm:p-4 md:p-5 border-b border-bff-border bg-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sticky top-0">
          <h2 className="section-header">{tabs.find(t => t.id === activeTab)?.label}</h2>

          {activeTab === 'WIP' && (
            <div className="flex gap-2 flex-wrap">
              {(['TODAY', 'TOMORROW', 'ALL'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setWipFilter(f)}
                  className={`px-4 py-1.5 text-sm font-bold rounded-lg border transition-colors ${
                    wipFilter === f ? 'bg-bff-accent border-bff-accent-dark text-bff-text' : 'bg-white border-bff-border text-bff-muted hover:bg-bff-surface-2'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-x-auto overflow-y-auto bg-white relative">
          {(isLoadingWip || isLoadingHist || isLoadingStock) && (
            <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-10 flex items-center justify-center font-bold text-bff-muted">Loading data...</div>
          )}

          <table className="w-full text-sm text-left min-w-[36rem]">
            <thead className="bg-bff-surface-2 text-bff-muted font-semibold sticky top-0 z-0 shadow-sm">
              {(activeTab === 'WIP' || activeTab === 'History') ? (
                <tr>
                  <th className="p-4 border-b border-bff-border">Ticket No</th>
                  <th className="p-4 border-b border-bff-border">Created Date</th>
                  <th className="p-4 border-b border-bff-border">Ready Date</th>
                  <th className="p-4 border-b border-bff-border">Services</th>
                  <th className="p-4 border-b border-bff-border text-center">Pieces</th>
                  <th className="p-4 border-b border-bff-border text-right">Total</th>
                </tr>
              ) : (
                <tr>
                  <th className="p-4 border-b border-bff-border">Item Name</th>
                  <th className="p-4 border-b border-bff-border">Category</th>
                  <th className="p-4 border-b border-bff-border text-right">Price</th>
                  <th className="p-4 border-b border-bff-border text-center">Current Stock</th>
                  <th className="p-4 border-b border-bff-border text-center">Actions</th>
                </tr>
              )}
            </thead>
            <tbody>
              {activeTab === 'WIP' && filteredWip.map(t => (
                <tr key={t.id} className="border-b border-bff-border hover:bg-bff-surface-2 transition-colors">
                  <td className="p-4 font-mono font-bold">{t.ticketNo}</td>
                  <td className="p-4 font-medium">{new Date(t.createdAt).toLocaleDateString()}</td>
                  <td className="p-4 font-medium text-bff-info">{t.readyDate || 'N/A'}</td>
                  <td className="p-4">
                    <div className="flex gap-1 flex-wrap">
                      {t.items?.map((item, i) => (
                        <span key={i} className="bg-white border border-bff-border px-2 py-0.5 rounded text-xs font-mono">{item.serviceCode}</span>
                      ))}
                    </div>
                  </td>
                  <td className="p-4 text-center font-bold">{t.pieces}</td>
                  <td className="p-4 text-right font-mono font-bold">${t.total.toFixed(2)}</td>
                </tr>
              ))}

              {activeTab === 'History' && historyTickets.map(t => (
                <tr key={t.id} className="border-b border-bff-border hover:bg-bff-surface-2 transition-colors opacity-75">
                  <td className="p-4 font-mono">{t.ticketNo}</td>
                  <td className="p-4 font-medium">{new Date(t.createdAt).toLocaleDateString()}</td>
                  <td className="p-4 font-medium">{t.readyDate || 'N/A'}</td>
                  <td className="p-4 text-sm truncate max-w-[200px]">{t.items?.map(i => i.serviceCode).join(', ')}</td>
                  <td className="p-4 text-center">{t.pieces}</td>
                  <td className="p-4 text-right font-mono">${t.total.toFixed(2)}</td>
                </tr>
              ))}

              {(activeTab === 'Stock' || activeTab === 'LowStock') &&
                stockItems.filter(i => activeTab === 'LowStock' ? i.stock < 5 : true).map(i => (
                <tr key={i.id} className={`border-b border-bff-border hover:bg-bff-surface-2 transition-colors ${i.stock < 5 ? 'bg-bff-danger/5' : ''}`}>
                  <td className="p-4 font-bold">{i.name}</td>
                  <td className="p-4"><span className="badge-muted">{i.category}</span></td>
                  <td className="p-4 text-right font-mono font-bold">${i.price.toFixed(2)}</td>
                  <td className="p-4 text-center">
                    <span className={i.stock < 5 ? 'text-bff-danger font-bold text-lg' : 'font-bold'}>{i.stock}</span>
                  </td>
                  <td className="p-4 text-center">
                    <button
                      onClick={() => openEditModal(i)}
                      className="text-bff-info font-semibold hover:underline"
                      aria-label={`Update stock for ${i.name}`}
                    >
                      Update
                    </button>
                  </td>
                </tr>
              ))}

              {/* Empty states */}
              {(activeTab === 'WIP' && filteredWip.length === 0) && (
                <tr><td colSpan={6} className="p-8 text-center text-bff-muted italic">No tickets in progress matching filters.</td></tr>
              )}
              {(activeTab === 'History' && historyTickets.length === 0) && (
                <tr><td colSpan={6} className="p-8 text-center text-bff-muted italic">No sales history available.</td></tr>
              )}
              {(activeTab === 'LowStock' && stockItems.filter(i => i.stock < 5).length === 0) && (
                <tr><td colSpan={5} className="p-8 text-center text-bff-success font-bold">All items are well stocked!</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Update Modal */}
      <CenteredModal
        isOpen={editingItem !== null}
        onClose={closeEditModal}
        title="Update Stock"
        width="max-w-sm"
      >
        {editingItem && (
          <div className="p-5 sm:p-6 flex flex-col gap-4">
            <div>
              <p className="font-bold text-bff-text text-base">{editingItem.name}</p>
              <p className="text-sm text-bff-muted">{editingItem.category} · ${editingItem.price.toFixed(2)}</p>
            </div>

            <div>
              <label htmlFor="stock-input" className="block text-sm font-semibold text-bff-text mb-1.5">
                New Stock Count
              </label>
              <input
                id="stock-input"
                ref={inputRef}
                type="number"
                min={0}
                step={1}
                value={stockInput}
                onChange={e => setStockInput(e.target.value)}
                onKeyDown={handleStockKeyDown}
                className="w-full border border-bff-border rounded-xl px-4 py-3 text-lg font-mono font-bold text-center focus:outline-none focus:ring-2 focus:ring-bff-accent"
                aria-label="New stock count"
                disabled={updateSalesItem.isPending}
              />
            </div>

            {updateError && (
              <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 flex items-center gap-2">
                <span className="shrink-0">✕</span>
                <span className="flex-1">{updateError}</span>
                <button onClick={() => setUpdateError('')} className="ml-auto text-red-400 hover:text-red-600 font-bold shrink-0" aria-label="Dismiss error">×</button>
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                onClick={closeEditModal}
                disabled={updateSalesItem.isPending}
                className="flex-1 py-3 rounded-xl border border-bff-border text-bff-muted font-semibold hover:bg-bff-surface-2 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveStock}
                disabled={updateSalesItem.isPending}
                className="flex-1 btn-primary py-3 disabled:opacity-50"
              >
                {updateSalesItem.isPending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        )}
      </CenteredModal>
    </div>
  );
}
