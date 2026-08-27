import React, { useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Search, Plus, AlertTriangle, Pen, Trash2, X, PackagePlus, PackageOpen, History } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  useListSupplies,
  getListSuppliesQueryKey,
  useCreateSupply,
  useUpdateSupply,
  useDeleteSupply,
  useReceiveSupply,
  useListSupplyHistory,
  getListSupplyHistoryQueryKey,
  type SupplyActivity,
} from '@workspace/api-client-react';

export type SupplyCategory = 'Polish' | 'Adhesive' | 'Laces' | 'Material' | 'Other';

export interface Supply {
  id: number;
  name: string;
  category: SupplyCategory;
  quantity: number;
  unit: string;
  reorderLevel: number;
  createdAt: string;
  updatedAt: string;
}

function getSupplyStatus(supply: Supply): 'OK' | 'Low' | 'Out' {
  if (supply.quantity === 0) return 'Out';
  if (supply.quantity <= supply.reorderLevel) return 'Low';
  return 'OK';
}

function formatActivityQuantity(quantity: number): string {
  return Number.isInteger(quantity)
    ? quantity.toString()
    : quantity.toFixed(3).replace(/\.?0+$/, '');
}

function formatActivityDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('en-CA', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
}

const activityLabels: Record<SupplyActivity['eventType'], { title: string; detail: string }> = {
  initial_stock: { title: 'Initial stock', detail: 'Supply added to inventory' },
  delivery: { title: 'Delivery received', detail: 'Stock added from a delivery' },
  manual_adjustment: { title: 'Manual adjustment', detail: 'Stock quantity updated manually' },
};

// ----------------------------------------------------------------------
// MODAL COMPONENT (Custom for this screen to ensure robust rendering)
// ----------------------------------------------------------------------
function Modal({ isOpen, onClose, title, children }: { isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#211F1D]/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#F7F6F2] border-2 border-[#D6D2C9] shadow-2xl rounded-sm w-full max-w-md max-h-[90dvh] overflow-y-auto flex flex-col zoom-in-95 duration-200">
        <div className="flex justify-between items-center p-4 border-b-2 border-[#D6D2C9] bg-[#EAE8E1]">
          <h2 className="text-lg font-bold text-[#211F1D] tracking-tight uppercase">{title}</h2>
          <button onClick={onClose} className="text-[#6D685F] hover:text-[#B23A25] transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-5">
          {children}
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------
// SCHEMAS
// ----------------------------------------------------------------------
const MAX_SUPPLY_AMOUNT = 999_999_999.999;
const hasAtMostThreeDecimalPlaces = (value: number) =>
  Math.abs(value * 1_000 - Math.round(value * 1_000)) < 0.000_000_1;

const supplyAmountSchema = z.coerce
  .number()
  .min(0, "Must be zero or greater")
  .max(MAX_SUPPLY_AMOUNT, "Amount is too large")
  .refine(hasAtMostThreeDecimalPlaces, "Use no more than 3 decimal places");

const supplySchema = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.enum(['Polish', 'Adhesive', 'Laces', 'Material', 'Other']),
  quantity: supplyAmountSchema,
  unit: z.string().min(1, "Unit required"),
  reorderLevel: supplyAmountSchema,
});
type SupplyFormData = z.infer<typeof supplySchema>;

const receiveSchema = z.object({
  amount: supplyAmountSchema.refine((value) => value > 0, "Must add more than zero"),
});
type ReceiveFormData = z.infer<typeof receiveSchema>;

// ----------------------------------------------------------------------
// MAIN PAGE
// ----------------------------------------------------------------------
export default function Supplies() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  
  const { data: supplies = [], isLoading, isError, refetch } = useListSupplies();
  const createSupply = useCreateSupply();
  const updateSupply = useUpdateSupply();
  const deleteSupply = useDeleteSupply();
  const receiveSupply = useReceiveSupply();

  // -- State --
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingSupply, setEditingSupply] = useState<Supply | null>(null);
  const [formError, setFormError] = useState('');

  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [receivingSupply, setReceivingSupply] = useState<Supply | null>(null);
  const [receiveError, setReceiveError] = useState('');

  const [deleteConfirmSupply, setDeleteConfirmSupply] = useState<Supply | null>(null);
  const [deleteError, setDeleteError] = useState('');

  const [historySupply, setHistorySupply] = useState<Supply | null>(null);

  const {
    data: supplyActivity = [],
    isLoading: isHistoryLoading,
    isError: isHistoryError,
    refetch: refetchHistory,
  } = useListSupplyHistory(historySupply?.id ?? 0, {
    query: {
      queryKey: getListSupplyHistoryQueryKey(historySupply?.id ?? 0),
      enabled: historySupply !== null,
    },
  });

  // -- Derived Data --
  const filteredSupplies = useMemo(() => {
    if (!search.trim()) return supplies;
    const lower = search.toLowerCase();
    return supplies.filter((s: Supply) => 
      s.name.toLowerCase().includes(lower) || 
      s.category.toLowerCase().includes(lower)
    );
  }, [supplies, search]);

  const lowStockCount = supplies.filter((s: Supply) => getSupplyStatus(s) === 'Low').length;
  const outOfStockCount = supplies.filter((s: Supply) => getSupplyStatus(s) === 'Out').length;

  // -- Forms --
  const { register: registerForm, handleSubmit: handleFormSubmit, reset: resetForm, formState: { errors: formErrors } } = useForm<SupplyFormData>({
    resolver: zodResolver(supplySchema),
    defaultValues: { quantity: 0, reorderLevel: 0, unit: 'each' }
  });

  const { register: registerReceive, handleSubmit: handleReceiveSubmit, reset: resetReceive, formState: { errors: receiveErrors } } = useForm<ReceiveFormData>({
    resolver: zodResolver(receiveSchema),
    defaultValues: { amount: 1 }
  });

  // -- Handlers --
  const openNewForm = () => {
    setEditingSupply(null);
    setFormError('');
    resetForm({ name: '', category: 'Polish', quantity: 0, unit: 'each', reorderLevel: 5 });
    setFormModalOpen(true);
  };

  const openEditForm = (supply: Supply) => {
    setEditingSupply(supply);
    setFormError('');
    resetForm(supply);
    setFormModalOpen(true);
  };

  const openReceiveForm = (supply: Supply) => {
    setReceivingSupply(supply);
    setReceiveError('');
    resetReceive({ amount: 1 });
    setReceiveModalOpen(true);
  };

  const openHistory = (supply: Supply) => {
    setHistorySupply(supply);
  };

  const onSaveSupply = (data: SupplyFormData) => {
    setFormError('');
    if (editingSupply) {
      updateSupply.mutate({ id: editingSupply.id, data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSuppliesQueryKey() });
          setFormModalOpen(false);
        },
        onError: () => setFormError('The supply could not be saved. Please try again.'),
      });
    } else {
      createSupply.mutate({ data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSuppliesQueryKey() });
          setFormModalOpen(false);
        },
        onError: () => setFormError('The supply could not be added. Please try again.'),
      });
    }
  };

  const onReceiveStock = (data: ReceiveFormData) => {
    setReceiveError('');
    if (receivingSupply) {
      receiveSupply.mutate({
        id: receivingSupply.id,
        data,
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSuppliesQueryKey() });
          setReceiveModalOpen(false);
          setReceiveError('');
        },
        onError: () => setReceiveError('The stock delivery could not be recorded. Please try again.'),
      });
    }
  };

  const openDeleteConfirm = (supply: Supply) => {
    setDeleteConfirmSupply(supply);
    setDeleteError('');
  };

  const onDelete = () => {
    if (!deleteConfirmSupply) return;
    setDeleteError('');
    deleteSupply.mutate({ id: deleteConfirmSupply.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSuppliesQueryKey() });
        setDeleteConfirmSupply(null);
        setFormModalOpen(false);
      },
      onError: () => setDeleteError('The supply could not be deleted. Please try again.'),
    });
  };

  return (
    <div className="flex-1 w-full h-full bg-[#EAE8E1] p-6 lg:p-10 font-sans text-[#211F1D] overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 border-b-4 border-[#32302D] pb-5">
          <div>
            <h1 className="text-3xl font-black uppercase tracking-tight text-[#211F1D] flex items-center gap-3">
              <PackageOpen className="text-[#A67C43]" size={32} />
              Workshop Supplies
            </h1>
            <p className="text-[#6D685F] font-medium mt-1">Track consumable stock, materials, and reorder thresholds.</p>
          </div>
          
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6D685F]" size={18} />
              <input
                type="search"
                placeholder="Search inventory..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#F7F6F2] border-2 border-[#D6D2C9] rounded-sm focus:outline-none focus:border-[#A67C43] focus:ring-1 focus:ring-[#A67C43] placeholder:text-[#9F998F] font-bold text-[#211F1D] transition-colors"
              />
            </div>
            <button
              onClick={openNewForm}
              className="flex items-center justify-center gap-2 px-6 py-2.5 bg-[#32302D] text-[#F7F6F2] font-black uppercase tracking-wider rounded-sm hover:bg-[#1A1917] active:scale-95 transition-all shadow-[2px_2px_0px_#A67C43] flex-shrink-0"
            >
              <Plus size={18} />
              <span className="hidden sm:inline">New Supply</span>
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="bg-[#F7F6F2] border-2 border-[#D6D2C9] p-4 rounded-sm flex flex-col justify-center">
            <span className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Total Items</span>
            <span className="text-2xl font-black text-[#211F1D]">{supplies.length}</span>
          </div>
          <div className={`border-2 p-4 rounded-sm flex flex-col justify-center ${lowStockCount > 0 ? 'bg-[#FFF7F5] border-[#E8B2A6]' : 'bg-[#F7F6F2] border-[#D6D2C9]'}`}>
            <span className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Low Stock Alerts</span>
            <div className="flex items-center gap-2">
              <span className={`text-2xl font-black ${lowStockCount > 0 ? 'text-[#B23A25]' : 'text-[#211F1D]'}`}>{lowStockCount}</span>
              {lowStockCount > 0 && <AlertTriangle size={18} className="text-[#B23A25]" />}
            </div>
          </div>
          <div className={`border-2 p-4 rounded-sm flex flex-col justify-center ${outOfStockCount > 0 ? 'bg-[#FFF0EE] border-[#D97F70]' : 'bg-[#F7F6F2] border-[#D6D2C9]'}`}>
            <span className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Out of Stock</span>
            <div className="flex items-center gap-2">
              <span className={`text-2xl font-black ${outOfStockCount > 0 ? 'text-[#B23A25]' : 'text-[#211F1D]'}`}>{outOfStockCount}</span>
              {outOfStockCount > 0 && <AlertTriangle size={18} className="text-[#B23A25]" />}
            </div>
          </div>
        </div>

        {/* Inventory Table Card */}
        <div className="bg-[#F7F6F2] border-2 border-[#D6D2C9] shadow-sm rounded-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left whitespace-nowrap" style={{ minWidth: '640px' }}>
              <thead>
                <tr className="bg-[#EAE8E1] border-b-2 border-[#D6D2C9]">
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-widest text-[#6D685F]">Item</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-widest text-[#6D685F]">Category</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-widest text-[#6D685F] text-right">Stock</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-widest text-[#6D685F]">Unit</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-widest text-[#6D685F] text-right">Reorder Level</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-widest text-[#6D685F] text-center">Status</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-widest text-[#6D685F] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y border-[#D6D2C9]">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-16 text-center text-[#6D685F] font-bold uppercase tracking-widest">
                      Loading inventory...
                    </td>
                  </tr>
                ) : isError ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-16 text-center">
                      <p className="font-bold text-[#B23A25]">Supplies could not be loaded.</p>
                      <button onClick={() => refetch()} className="mt-3 text-sm font-black uppercase tracking-wider text-[#32302D] underline">
                        Try again
                      </button>
                    </td>
                  </tr>
                ) : filteredSupplies.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-16 text-center">
                      <div className="flex flex-col items-center justify-center text-[#6D685F]">
                        <PackageOpen size={48} className="mb-4 opacity-50" />
                        <span className="font-bold uppercase tracking-widest">
                          {search ? "No supplies matched your search." : "No supplies found. Add some to get started."}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredSupplies.map((supply: Supply) => {
                    const status = getSupplyStatus(supply);
                    const isLow = status === 'Low';
                    const isOut = status === 'Out';
                    return (
                      <tr key={supply.id} className={`group hover:bg-[#F2F0EA] transition-colors ${isOut ? 'bg-[#FFF0EE]' : isLow ? 'bg-[#FFF9E8]' : ''}`}>
                        <td className="px-5 py-4">
                          <span className="font-black text-[#211F1D] text-[15px]">{supply.name}</span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#6D685F]">{supply.category}</span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {(isLow || isOut) && <AlertTriangle size={16} className={`${isOut ? 'text-[#B23A25]' : 'text-[#A67C43]'} animate-pulse`} />}
                            <span className={`font-mono text-xl font-black ${isOut ? 'text-[#B23A25]' : isLow ? 'text-[#A67C43]' : 'text-[#32302D]'}`}>
                              {supply.quantity}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-sm font-bold text-[#6D685F]">{supply.unit}</span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <span className="font-mono text-base font-bold text-[#A89F91]">
                            {supply.reorderLevel}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className={`inline-flex rounded-sm px-2 py-1 text-xs font-black uppercase tracking-wider ${
                            isOut
                              ? 'bg-[#B23A25] text-white'
                              : isLow
                                ? 'bg-[#F3D6A5] text-[#68430B]'
                                : 'bg-[#D7E5D5] text-[#28503A]'
                          }`}>
                            {status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-2 opacity-100 sm:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              onClick={() => openReceiveForm(supply)}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#EAE8E1] text-[#32302D] hover:bg-[#A67C43] hover:text-[#F7F6F2] font-black text-xs uppercase tracking-widest rounded-sm transition-colors border-2 border-[#D6D2C9] hover:border-[#A67C43]"
                            >
                              <PackagePlus size={14} />
                              Receive
                            </button>
                            <button
                              onClick={() => openHistory(supply)}
                              className="p-1.5 text-[#6D685F] hover:text-[#211F1D] hover:bg-[#EAE8E1] rounded-sm transition-colors border-2 border-transparent hover:border-[#D6D2C9]"
                              title={`View ${supply.name} stock history`}
                              aria-label={`View ${supply.name} stock history`}
                            >
                              <History size={16} />
                            </button>
                            <button
                              onClick={() => openEditForm(supply)}
                              className="p-1.5 text-[#6D685F] hover:text-[#211F1D] hover:bg-[#EAE8E1] rounded-sm transition-colors border-2 border-transparent hover:border-[#D6D2C9]"
                              title="Edit Supply"
                            >
                              <Pen size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* --- MODALS --- */}

      {/* New/Edit Supply Form Modal */}
      <Modal isOpen={formModalOpen} onClose={() => { setFormModalOpen(false); setFormError(''); }} title={editingSupply ? "Edit Supply" : "New Supply"}>
        <form onSubmit={handleFormSubmit(onSaveSupply)} className="space-y-5">
          {formError && (
            <div
              role="alert"
              className="rounded-sm bg-[#FFF7F5] border-2 border-[#E8B2A6] px-3 py-2.5 text-sm font-bold text-[#B23A25] flex items-center gap-2"
            >
              <span className="shrink-0">✕</span>
              <span className="flex-1">{formError}</span>
              <button
                type="button"
                onClick={() => setFormError('')}
                className="ml-auto text-[#B23A25]/60 hover:text-[#B23A25] font-bold shrink-0"
                aria-label="Dismiss error"
              >×</button>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Item Name</label>
            <input
              {...registerForm('name')}
              autoFocus
              className="w-full px-3 py-2.5 bg-white border-2 border-[#D6D2C9] rounded-sm focus:outline-none focus:border-[#A67C43] font-bold text-[#211F1D] transition-colors"
              placeholder="e.g. Black Edge Ink"
            />
            {formErrors.name && <span className="text-xs text-[#B23A25] font-bold">{formErrors.name.message}</span>}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Category</label>
            <select
              {...registerForm('category')}
              className="w-full px-3 py-2.5 bg-white border-2 border-[#D6D2C9] rounded-sm focus:outline-none focus:border-[#A67C43] font-bold text-[#211F1D] transition-colors"
            >
              <option value="Polish">Polish</option>
              <option value="Adhesive">Adhesive</option>
              <option value="Laces">Laces</option>
              <option value="Material">Material</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="flex gap-4">
            <div className="space-y-1.5 flex-1">
              <label className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Stock</label>
              <input
                type="number"
                min="0"
                max={MAX_SUPPLY_AMOUNT}
                step="0.001"
                {...registerForm('quantity')}
                className="w-full px-3 py-2.5 bg-white border-2 border-[#D6D2C9] rounded-sm focus:outline-none focus:border-[#A67C43] font-mono font-black text-[#211F1D] transition-colors"
              />
            </div>
            <div className="space-y-1.5 flex-1">
              <label className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Unit</label>
              <input
                {...registerForm('unit')}
                placeholder="oz, pairs..."
                className="w-full px-3 py-2.5 bg-white border-2 border-[#D6D2C9] rounded-sm focus:outline-none focus:border-[#A67C43] font-bold text-[#211F1D] transition-colors"
              />
              {formErrors.unit && <span className="text-xs text-[#B23A25] font-bold">{formErrors.unit.message}</span>}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Reorder Threshold</label>
            <div className="flex items-center gap-4 bg-[#EAE8E1] p-3 border-2 border-[#D6D2C9] rounded-sm">
              <input
                type="number"
                min="0"
                max={MAX_SUPPLY_AMOUNT}
                step="0.001"
                {...registerForm('reorderLevel')}
                className="w-24 px-3 py-2 bg-white border-2 border-[#D6D2C9] rounded-sm focus:outline-none focus:border-[#A67C43] font-mono font-black text-[#211F1D] transition-colors"
              />
              <span className="text-xs text-[#6D685F] font-bold uppercase leading-tight">
                Alert triggered when stock falls to this level.
              </span>
            </div>
          </div>

          <div className="pt-4 flex justify-between items-center border-t-2 border-[#D6D2C9] mt-6">
            {editingSupply ? (
              <button
                type="button"
                onClick={() => { setFormModalOpen(false); openDeleteConfirm(editingSupply); }}
                className="flex items-center gap-1.5 px-3 py-2 text-[#B23A25] hover:bg-[#FFF7F5] rounded-sm transition-colors text-sm font-black uppercase tracking-widest"
              >
                <Trash2 size={16} /> Delete
              </button>
            ) : (
              <div></div>
            )}
            
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { setFormModalOpen(false); setFormError(''); }}
                className="px-5 py-2.5 font-bold uppercase tracking-wider text-[#6D685F] hover:bg-[#EAE8E1] hover:text-[#211F1D] rounded-sm transition-colors text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createSupply?.isPending || updateSupply?.isPending}
                className="px-6 py-2.5 bg-[#32302D] text-[#F7F6F2] font-black uppercase tracking-widest rounded-sm hover:bg-[#1A1917] active:scale-95 transition-all shadow-[2px_2px_0px_#A67C43] text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {createSupply?.isPending || updateSupply?.isPending ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Supply Stock History Modal */}
      <Modal isOpen={historySupply !== null} onClose={() => setHistorySupply(null)} title="Stock Activity">
        {historySupply && (
          <div className="space-y-5">
            <div className="bg-[#EAE8E1] p-4 rounded-sm border-2 border-[#D6D2C9] flex justify-between items-center gap-4">
              <div className="min-w-0">
                <h3 className="font-black text-[#211F1D] text-lg truncate">{historySupply.name}</h3>
                <span className="text-xs font-bold uppercase tracking-widest text-[#8C8578]">
                  {historySupply.category} · {historySupply.unit}
                </span>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Current</div>
                <div className="font-mono text-2xl font-black text-[#32302D]">
                  {formatActivityQuantity(historySupply.quantity)}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Most Recent First</h3>
                <span className="text-xs font-bold text-[#8C8578]">{supplyActivity.length} entries</span>
              </div>

              {isHistoryLoading ? (
                <div className="py-10 text-center text-[#6D685F] font-bold uppercase tracking-widest text-xs">
                  Loading activity...
                </div>
              ) : isHistoryError ? (
                <div className="py-8 text-center">
                  <p className="font-bold text-[#B23A25]">Activity could not be loaded.</p>
                  <button
                    type="button"
                    onClick={() => refetchHistory()}
                    className="mt-3 text-sm font-black uppercase tracking-wider text-[#32302D] underline"
                  >
                    Try again
                  </button>
                </div>
              ) : supplyActivity.length === 0 ? (
                <div className="py-10 px-4 text-center border-2 border-dashed border-[#D6D2C9] text-[#6D685F]">
                  <History size={28} className="mx-auto mb-3 opacity-50" />
                  <p className="font-bold uppercase tracking-widest text-xs">No stock activity recorded yet.</p>
                </div>
              ) : (
                <ol className="max-h-80 overflow-y-auto divide-y-2 divide-[#EAE8E1] border-y-2 border-[#D6D2C9]">
                  {supplyActivity.map((activity) => {
                    const label = activityLabels[activity.eventType];
                    const isIncrease = activity.quantityChange > 0;
                    return (
                      <li key={activity.id} className="py-4 flex gap-3">
                        <div className={`mt-1 h-2.5 w-2.5 rounded-full shrink-0 ${
                          activity.eventType === 'delivery'
                            ? 'bg-[#A67C43]'
                            : activity.eventType === 'manual_adjustment'
                              ? 'bg-[#6D685F]'
                              : 'bg-[#28503A]'
                        }`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-black text-[#211F1D]">{label.title}</p>
                              <p className="text-xs font-bold text-[#8C8578] mt-0.5">
                                {activity.userName ?? label.detail}
                              </p>
                            </div>
                            <span className={`font-mono font-black text-sm shrink-0 ${
                              isIncrease ? 'text-[#28503A]' : activity.quantityChange < 0 ? 'text-[#B23A25]' : 'text-[#6D685F]'
                            }`}>
                              {isIncrease ? '+' : ''}{formatActivityQuantity(activity.quantityChange)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3 mt-2 text-xs font-bold">
                            <span className="text-[#6D685F]">
                              {formatActivityQuantity(activity.quantityBefore)} → {formatActivityQuantity(activity.quantityAfter)} {historySupply.unit}
                            </span>
                            <time className="text-[#8C8578] shrink-0">{formatActivityDate(activity.createdAt)}</time>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Receive Stock Modal */}
      <Modal isOpen={receiveModalOpen} onClose={() => { setReceiveModalOpen(false); setReceiveError(''); }} title="Receive Stock">
        {receivingSupply && (
          <form onSubmit={handleReceiveSubmit(onReceiveStock)} className="space-y-6">
            
            {receiveError && (
              <div
                role="alert"
                className="rounded-sm bg-[#FFF7F5] border-2 border-[#E8B2A6] px-3 py-2.5 text-sm font-bold text-[#B23A25] flex items-center gap-2"
              >
                <span className="shrink-0">✕</span>
                <span className="flex-1">{receiveError}</span>
                <button
                  type="button"
                  onClick={() => setReceiveError('')}
                  className="ml-auto text-[#B23A25]/60 hover:text-[#B23A25] font-bold shrink-0"
                  aria-label="Dismiss error"
                >×</button>
              </div>
            )}

            <div className="bg-[#EAE8E1] p-4 rounded-sm border-2 border-[#D6D2C9] flex justify-between items-center">
              <div>
                <h3 className="font-black text-[#211F1D] text-lg">{receivingSupply.name}</h3>
                <span className="text-xs font-bold uppercase tracking-widest text-[#8C8578]">{receivingSupply.category}</span>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Current</div>
                <div className="font-mono text-2xl font-black text-[#32302D]">{receivingSupply.quantity} <span className="text-sm font-bold text-[#8C8578]">{receivingSupply.unit}</span></div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-[#6D685F]">Amount to Add</label>
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Plus className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8C8578]" size={20} />
                  <input
                    type="number"
                    min="0.001"
                    max={MAX_SUPPLY_AMOUNT}
                    step="0.001"
                    autoFocus
                    {...registerReceive('amount')}
                    onFocus={(e) => e.target.select()}
                    className="w-full pl-12 pr-4 py-4 bg-white border-2 border-[#32302D] shadow-[2px_2px_0px_#A67C43] rounded-sm focus:outline-none focus:shadow-[4px_4px_0px_#A67C43] transition-all font-mono font-black text-3xl text-[#211F1D]"
                  />
                </div>
                <span className="text-lg font-black uppercase tracking-widest text-[#6D685F] w-16">{receivingSupply.unit}</span>
              </div>
              {receiveErrors.amount && <span className="text-xs text-[#B23A25] font-bold">{receiveErrors.amount.message}</span>}
            </div>

            <div className="pt-4 flex justify-end gap-2 border-t-2 border-[#D6D2C9]">
              <button
                type="button"
                onClick={() => { setReceiveModalOpen(false); setReceiveError(''); }}
                className="px-5 py-2.5 font-bold uppercase tracking-wider text-[#6D685F] hover:bg-[#EAE8E1] hover:text-[#211F1D] rounded-sm transition-colors text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={receiveSupply.isPending}
                className="px-6 py-2.5 bg-[#A67C43] text-[#F7F6F2] font-black uppercase tracking-widest rounded-sm hover:bg-[#8B6532] active:scale-95 transition-all shadow-[2px_2px_0px_#32302D] text-sm disabled:opacity-50 flex items-center gap-2"
              >
                <PackagePlus size={18} />
                {receiveSupply.isPending ? 'Updating...' : 'Receive'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteConfirmSupply !== null}
        onClose={() => { setDeleteConfirmSupply(null); setDeleteError(''); }}
        title="Delete Supply"
      >
        {deleteConfirmSupply && (
          <div className="space-y-5">
            {deleteError && (
              <div
                role="alert"
                className="rounded-sm bg-[#FFF7F5] border-2 border-[#E8B2A6] px-3 py-2.5 text-sm font-bold text-[#B23A25] flex items-center gap-2"
              >
                <span className="shrink-0">✕</span>
                <span className="flex-1">{deleteError}</span>
                <button
                  type="button"
                  onClick={() => setDeleteError('')}
                  className="ml-auto text-[#B23A25]/60 hover:text-[#B23A25] font-bold shrink-0"
                  aria-label="Dismiss error"
                >×</button>
              </div>
            )}
            <p className="text-[#6D685F] font-bold">
              Delete <span className="text-[#211F1D]">{deleteConfirmSupply.name}</span>? This cannot be undone.
            </p>
            <div className="bg-[#FFF7F5] border-2 border-[#E8B2A6] rounded-sm p-3 text-sm text-[#B23A25] font-bold">
              ⚠️ All stock history for this item will be permanently removed.
            </div>
            <div className="flex gap-2 justify-end pt-2 border-t-2 border-[#D6D2C9]">
              <button
                type="button"
                onClick={() => { setDeleteConfirmSupply(null); setDeleteError(''); }}
                className="px-5 py-2.5 font-bold uppercase tracking-wider text-[#6D685F] hover:bg-[#EAE8E1] hover:text-[#211F1D] rounded-sm transition-colors text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteSupply.isPending}
                onClick={onDelete}
                className="px-6 py-2.5 bg-[#B23A25] text-[#F7F6F2] font-black uppercase tracking-widest rounded-sm hover:bg-[#8C2D1E] active:scale-95 transition-all text-sm disabled:opacity-50 flex items-center gap-2"
              >
                <Trash2 size={16} />
                {deleteSupply.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
}
