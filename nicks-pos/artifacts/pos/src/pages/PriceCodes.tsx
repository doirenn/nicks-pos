import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { DEFAULT_PRICE_CODES, loadPriceCodes, savePriceCodes, type PriceCode } from '@/lib/priceCodes';

export default function PriceCodes() {
  const [, setLocation] = useLocation();
  const [codes, setCodes] = useState<PriceCode[]>(() => loadPriceCodes());
  const [draft, setDraft] = useState({ code: '', label: '', service: 'R' as PriceCode['service'], price: '0.00' });
  const [notice, setNotice] = useState('');

  const persist = (next: PriceCode[]) => {
    setCodes(next);
    savePriceCodes(next);
    setNotice('Price codes saved. New tickets pick up these defaults.');
  };

  const addCode = () => {
    const price = Number(draft.price);
    if (!draft.code.trim() || !draft.label.trim() || !Number.isFinite(price) || price < 0) {
      setNotice('Code, label, and a non-negative price are required.');
      return;
    }
    persist([...codes.filter((c) => c.code !== draft.code.trim().toUpperCase()), {
      code: draft.code.trim().toUpperCase(),
      label: draft.label.trim(),
      service: draft.service,
      price,
    }]);
    setDraft({ code: '', label: '', service: 'R', price: '0.00' });
  };

  return (
    <div className="p-6 md:p-8 h-full overflow-y-auto max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-bff-text">Price Codes</h1>
          <p className="text-bff-muted mt-1">Shop labour catalogue used when dropping a new ticket.</p>
        </div>
        <button className="btn-secondary" onClick={() => setLocation('/utility')}>Back to Utility</button>
      </div>

      {notice && <div className="mb-4 rounded-xl bg-bff-surface-2 border border-bff-border px-4 py-3 text-sm">{notice}</div>}

      <div className="card p-4 mb-6 grid grid-cols-1 md:grid-cols-5 gap-3">
        <input className="input" placeholder="Code" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
        <input className="input md:col-span-2" placeholder="Label" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
        <select className="input" value={draft.service} onChange={(e) => setDraft({ ...draft, service: e.target.value as PriceCode['service'] })}>
          <option value="R">Repair</option>
          <option value="A">Alteration</option>
          <option value="S">Shine</option>
          <option value="D">Deep clean</option>
        </select>
        <div className="flex gap-2">
          <input className="input flex-1" placeholder="Price" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
          <button className="btn-primary" data-testid="btn-add-price-code" onClick={addCode}>Add</button>
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-bff-muted">
            <th className="py-2">Code</th>
            <th>Service</th>
            <th>Label</th>
            <th className="text-right">Price</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {codes.map((row) => (
            <tr key={row.code} className="border-t border-bff-border">
              <td className="py-2 font-mono font-bold">{row.code}</td>
              <td>{row.service}</td>
              <td>{row.label}</td>
              <td className="text-right font-mono">${row.price.toFixed(2)}</td>
              <td className="text-right">
                <button className="text-red-600 text-xs font-bold" onClick={() => persist(codes.filter((c) => c.code !== row.code))}>Remove</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <button className="btn-secondary mt-6" onClick={() => persist(DEFAULT_PRICE_CODES)}>Restore defaults</button>
    </div>
  );
}
