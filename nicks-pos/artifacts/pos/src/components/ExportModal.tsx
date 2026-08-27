import React, { useState } from 'react';
import { CenteredModal } from './CenteredModal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type ExportStatus = 'idle' | 'loading' | 'done' | 'error';

const DATASETS = [
  {
    id: 'customers',
    label: 'Customers',
    icon: '👥',
    description: 'All customer records including contact info, type, ranking, and store credit.',
    endpoint: '/api/export/customers',
    filename: `customers-${new Date().toISOString().slice(0, 10)}.csv`,
  },
];

export function ExportModal({ isOpen, onClose }: Props) {
  const [selected, setSelected] = useState<string>('customers');
  const [status, setStatus] = useState<ExportStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleClose = () => {
    setStatus('idle');
    setErrorMsg('');
    onClose();
  };

  const handleExport = async () => {
    const dataset = DATASETS.find(d => d.id === selected);
    if (!dataset) return;

    setStatus('loading');
    setErrorMsg('');

    try {
      const res = await fetch(dataset.endpoint);
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Server error ${res.status}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = dataset.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setStatus('done');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setStatus('error');
    }
  };

  return (
    <CenteredModal isOpen={isOpen} onClose={handleClose} title="Export Data">
      <div className="p-4 min-w-[320px] flex flex-col gap-5">

        {/* Dataset selector */}
        <div className="flex flex-col gap-2">
          <p className="text-sm text-bff-muted">Choose a dataset to export:</p>
          {DATASETS.map(d => (
            <button
              key={d.id}
              onClick={() => { setSelected(d.id); setStatus('idle'); setErrorMsg(''); }}
              className={`card border p-4 text-left transition-all ${
                selected === d.id
                  ? 'border-bff-accent bg-bff-accent/5'
                  : 'border-bff-border hover:border-bff-accent/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">{d.icon}</span>
                <div>
                  <div className="font-semibold text-sm text-bff-text">{d.label}</div>
                  <div className="text-xs text-bff-muted mt-0.5">{d.description}</div>
                </div>
                {selected === d.id && (
                  <span className="ml-auto text-bff-accent text-lg">✓</span>
                )}
              </div>
            </button>
          ))}
        </div>

        {/* Status feedback */}
        {status === 'done' && (
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
            <span className="text-green-600 text-lg">✅</span>
            <p className="text-sm text-green-700">Download started successfully.</p>
          </div>
        )}

        {status === 'error' && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            <span className="text-red-500 text-lg">⚠️</span>
            <p className="text-sm text-red-700">{errorMsg || 'Export failed. Please try again.'}</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <button onClick={handleClose} className="btn-secondary px-6">
            {status === 'done' ? 'Close' : 'Cancel'}
          </button>
          <button
            onClick={handleExport}
            disabled={status === 'loading'}
            className="btn-primary px-6 disabled:opacity-50"
          >
            {status === 'loading' ? 'Exporting…' : '📥 Export CSV'}
          </button>
        </div>
      </div>
    </CenteredModal>
  );
}
