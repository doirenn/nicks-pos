import React, { useState } from 'react';
import { useLocation } from 'wouter';

interface FormTemplate {
  id: string;
  name: string;
  category: string;
  icon: string;
  desc: string;
  fields: string[];
}

const FORMS: FormTemplate[] = [
  {
    id: 'work-order',
    name: 'Repair Work Order',
    category: 'Tickets',
    icon: '🔧',
    desc: 'Detailed repair instructions for the technician',
    fields: ['Customer Name', 'Phone', 'Item Description', 'Repair Type', 'Requested By', 'Due Date', 'Special Instructions', 'Estimated Cost'],
  },
  {
    id: 'customer-auth',
    name: 'Customer Authorisation',
    category: 'Tickets',
    icon: '✍️',
    desc: 'Customer sign-off before expensive repairs',
    fields: ['Customer Name', 'Ticket No', 'Item', 'Repair Description', 'Estimated Cost', 'Customer Signature', 'Date'],
  },
  {
    id: 'void-refund',
    name: 'Void / Refund Request',
    category: 'Payments',
    icon: '↩️',
    desc: 'Manager-approved void or refund documentation',
    fields: ['Ticket No', 'Original Amount', 'Refund Amount', 'Reason', 'Manager Name', 'Manager Signature', 'Date'],
  },
  {
    id: 'petty-cash',
    name: 'Petty Cash Voucher',
    category: 'Payments',
    icon: '💵',
    desc: 'Record small cash disbursements',
    fields: ['Amount', 'Paid To', 'Purpose', 'Receipt Attached', 'Authorised By', 'Date'],
  },
  {
    id: 'incident',
    name: 'Incident Report',
    category: 'Operations',
    icon: '⚠️',
    desc: 'Log customer complaints or in-store incidents',
    fields: ['Date & Time', 'Customer Involved', 'Staff Involved', 'Description', 'Action Taken', 'Manager Signature'],
  },
  {
    id: 'inventory-adj',
    name: 'Inventory Adjustment',
    category: 'Operations',
    icon: '📦',
    desc: 'Record manual stock corrections',
    fields: ['Item Name', 'Category', 'Previous Qty', 'New Qty', 'Reason', 'Authorised By', 'Date'],
  },
];

const CATEGORIES = [...new Set(FORMS.map(f => f.category))];

export default function ManagerForms() {
  const [, setLocation]   = useLocation();
  const [activeCategory,  setActiveCategory]  = useState('All');
  const [selected,        setSelected]        = useState<FormTemplate | null>(null);
  const [formData,        setFormData]        = useState<Record<string, string>>({});
  const [printed,         setPrinted]         = useState(false);

  const visible = FORMS.filter(f => activeCategory === 'All' || f.category === activeCategory);

  const openForm = (f: FormTemplate) => {
    setSelected(f);
    setFormData({});
    setPrinted(false);
  };

  const handlePrint = () => {
    window.print();
    setPrinted(true);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900">

      {/* Header */}
      <div className="px-3 sm:px-6 py-3 bg-slate-800 border-b border-slate-600 flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
        <button onClick={() => setLocation('/manager')} className="text-slate-400 hover:text-orange-400 font-bold text-sm transition-colors">← Manager</button>
        <span className="text-slate-600">|</span>
        <span className="text-orange-400 font-black text-sm uppercase tracking-widest">📝 Forms & Templates</span>
      </div>

      <div className="flex flex-col md:flex-row flex-1 min-h-0">

        {/* Category sidebar — horizontal scrollable strip on mobile, vertical sidebar on md+ */}
        <div className="w-full md:w-40 bg-slate-800 border-b md:border-b-0 md:border-r border-slate-600 flex flex-row md:flex-col shrink-0 p-2 gap-1 overflow-x-auto">
          <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-2 py-1 hidden md:block">Category</div>
          {['All', ...CATEGORIES].map(cat => (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              className={`px-3 py-2 rounded-lg text-xs font-bold text-left transition-all whitespace-nowrap
                ${activeCategory === cat ? 'bg-orange-500 text-white' : 'text-slate-300 hover:bg-slate-700'}`}>
              {cat}
            </button>
          ))}
        </div>

        {/* Forms grid — 1 col on mobile, 2 on sm, 3 on lg */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {visible.map(f => (
              <button key={f.id} onClick={() => openForm(f)}
                className="flex flex-col items-start gap-3 p-4 bg-slate-800 border-2 border-slate-600 rounded-xl text-left hover:border-orange-500/60 hover:bg-slate-700 transition-all group">
                <span className="text-3xl group-hover:scale-110 transition-transform">{f.icon}</span>
                <div>
                  <div className="font-bold text-sm text-white group-hover:text-orange-300 transition-colors">{f.name}</div>
                  <div className="text-[10px] text-slate-400 mt-1 leading-relaxed">{f.desc}</div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-700 text-slate-400 border border-slate-600">{f.category}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Form fill modal — full-width on phones with calc overlay */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
          <div className="bg-slate-800 border border-slate-600 rounded-2xl shadow-2xl w-full max-w-[calc(100vw-1.5rem)] sm:max-w-[520px] max-h-[90vh] sm:max-h-[85vh] flex flex-col overflow-hidden">

            {/* Modal header */}
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-600 bg-slate-800 shrink-0">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <span className="text-2xl shrink-0">{selected.icon}</span>
                <div className="min-w-0">
                  <div className="font-black text-white text-sm truncate">{selected.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">{selected.desc}</div>
                </div>
              </div>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white font-black text-xs transition-colors ml-2 shrink-0">✕</button>
            </div>

            {/* Fields — single column */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-700">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nick's Shoe Repair, Toronto</span>
                <span className="text-slate-600">·</span>
                <span className="text-[10px] text-slate-500 font-mono">{new Date().toLocaleDateString()}</span>
              </div>
              {selected.fields.map(field => (
                <div key={field}>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">{field}</label>
                  {field.toLowerCase().includes('instruction') || field.toLowerCase().includes('description') || field.toLowerCase().includes('reason') || field.toLowerCase().includes('purpose') ? (
                    <textarea
                      value={formData[field] ?? ''}
                      onChange={e => setFormData(d => ({ ...d, [field]: e.target.value }))}
                      rows={2}
                      className="w-full rounded-lg border border-slate-600 bg-slate-700 text-white px-3 py-2 text-sm outline-none focus:border-orange-400 resize-none placeholder-slate-500"
                    />
                  ) : (
                    <input
                      type={field.toLowerCase().includes('date') ? 'date' : field.toLowerCase().includes('amount') || field.toLowerCase().includes('cost') ? 'number' : 'text'}
                      value={formData[field] ?? ''}
                      onChange={e => setFormData(d => ({ ...d, [field]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-600 bg-slate-700 text-white px-3 py-2 text-sm outline-none focus:border-orange-400 placeholder-slate-500"
                    />
                  )}
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="flex gap-3 px-4 sm:px-5 py-3 sm:py-4 border-t border-slate-600 shrink-0">
              <button onClick={() => setSelected(null)} className="flex-1 py-2.5 rounded-xl bg-slate-700 border border-slate-500 text-slate-300 text-sm font-bold hover:bg-slate-600 transition-colors">Cancel</button>
              <button onClick={handlePrint}
                className={`flex-1 py-2.5 rounded-xl text-sm font-black transition-colors
                  ${printed ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-orange-500 hover:bg-orange-600 text-white'}`}>
                {printed ? '✓ Printed' : '🖨️ Print Form'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
