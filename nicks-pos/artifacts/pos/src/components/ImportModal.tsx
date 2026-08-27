import React, { useRef, useState } from 'react';
import { CenteredModal } from './CenteredModal';

// ── Column aliases ──────────────────────────────────────────────────────────
const CUSTOMER_ALIASES: Record<string, string> = {
  // firstName
  firstname: 'firstName', fname: 'firstName', givenname: 'firstName',
  first: 'firstName', firstnames: 'firstName',
  // lastName
  lastname: 'lastName', lname: 'lastName', surname: 'lastName',
  familyname: 'lastName', last: 'lastName',
  // phone
  phone: 'phone', telephone: 'phone', tel: 'phone', mobile: 'phone',
  cell: 'phone', phonenumber: 'phone', cellphone: 'phone',
  // email
  email: 'email', emailaddress: 'email', mail: 'email',
  // address
  address: 'address', streetaddress: 'address', street: 'address', addr: 'address',
  // city
  city: 'city', town: 'city',
  // province / state
  province: 'province', state: 'province', prov: 'province',
  // postalCode
  postalcode: 'postalCode', postal: 'postalCode', zip: 'postalCode',
  zipcode: 'postalCode', postcode: 'postalCode',
  // type
  type: 'type', customertype: 'type', accounttype: 'type',
  // ranking / tier
  ranking: 'ranking', rank: 'ranking', tier: 'ranking', membershiptier: 'ranking',
  // memo / notes
  memo: 'memo', notes: 'memo', note: 'memo', comments: 'memo', comment: 'memo',
};

const VENDOR_ALIASES: Record<string, string> = {
  // name
  name: 'name', vendorname: 'name', companyname: 'name', company: 'name',
  supplier: 'name', suppliername: 'name', business: 'name',
  // contact
  contact: 'contact', contactname: 'contact', contactperson: 'contact',
  representative: 'contact', rep: 'contact', attn: 'contact',
  // phone
  phone: 'phone', telephone: 'phone', tel: 'phone', mobile: 'phone',
  cell: 'phone', phonenumber: 'phone',
  // email
  email: 'email', emailaddress: 'email', mail: 'email',
  // address
  address: 'address', streetaddress: 'address', street: 'address', addr: 'address',
  // city
  city: 'city', town: 'city',
  // province / state
  province: 'province', state: 'province', prov: 'province',
  // postalCode
  postalcode: 'postalCode', postal: 'postalCode', zip: 'postalCode',
  zipcode: 'postalCode', postcode: 'postalCode',
  // notes / memo
  notes: 'notes', note: 'notes', memo: 'notes', comments: 'notes', comment: 'notes',
};

const CUSTOMER_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'firstName',  label: 'First Name'   },
  { key: 'lastName',   label: 'Last Name'    },
  { key: 'phone',      label: 'Phone'        },
  { key: 'email',      label: 'Email'        },
  { key: 'address',    label: 'Address'      },
  { key: 'city',       label: 'City'         },
  { key: 'province',   label: 'Province'     },
  { key: 'postalCode', label: 'Postal Code'  },
  { key: 'type',       label: 'Type'         },
  { key: 'ranking',    label: 'Ranking'      },
  { key: 'memo',       label: 'Memo'         },
];

const VENDOR_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'name',       label: 'Vendor Name'  },
  { key: 'contact',    label: 'Contact'      },
  { key: 'phone',      label: 'Phone'        },
  { key: 'email',      label: 'Email'        },
  { key: 'address',    label: 'Address'      },
  { key: 'city',       label: 'City'         },
  { key: 'province',   label: 'Province'     },
  { key: 'postalCode', label: 'Postal Code'  },
  { key: 'notes',      label: 'Notes'        },
];

const CUSTOMER_REQUIRED = ['firstName', 'lastName', 'phone'];
const VENDOR_REQUIRED   = ['name'];

// ── CSV parser ──────────────────────────────────────────────────────────────
function parseCsv(text: string): { headers: string[]; rows: string[][] } {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const result: string[][] = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    const row: string[] = [];
    let inQuote = false;
    let cell = '';
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuote && line[i + 1] === '"') { cell += '"'; i++; }
        else { inQuote = !inQuote; }
      } else if (ch === ',' && !inQuote) {
        row.push(cell); cell = '';
      } else {
        cell += ch;
      }
    }
    row.push(cell);
    result.push(row);
  }

  const headers = (result[0] ?? []).map(h => h.trim());
  const rows = result.slice(1);
  return { headers, rows };
}

function normalise(h: string) {
  return h.toLowerCase().replace(/[\s_\-]/g, '');
}

function autoMap(headers: string[], aliases: Record<string, string>): Record<string, string> {
  const mapping: Record<string, string> = {};
  for (const h of headers) {
    const field = aliases[normalise(h)];
    if (field) mapping[h] = field;
  }
  return mapping;
}

// ── Types ───────────────────────────────────────────────────────────────────
type ImportType = 'customers' | 'vendors';
type Step = 'select' | 'preview' | 'result';

interface ImportResult {
  inserted: number;
  skipped: number;
  errors: string[];
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const TYPE_META: Record<ImportType, {
  icon: string;
  label: string;
  sub: string;
  fields: Array<{ key: string; label: string }>;
  required: string[];
  aliases: Record<string, string>;
  endpoint: string;
  formatHint: string;
  skipNote: string;
  blankFilter: (r: Record<string, string>) => boolean;
}> = {
  customers: {
    icon: '👥',
    label: 'Customers',
    sub: 'Names, addresses, contact info',
    fields: CUSTOMER_FIELDS,
    required: CUSTOMER_REQUIRED,
    aliases: CUSTOMER_ALIASES,
    endpoint: '/api/import/customers',
    formatHint: 'firstName, lastName, phone, email, address, city, province, postalCode, type, ranking, memo',
    skipNote: 'Skipped rows already existed in the database (matched by phone number).',
    blankFilter: (r) => !!(r.firstName || r.lastName || r.phone),
  },
  vendors: {
    icon: '🏢',
    label: 'Vendors',
    sub: 'Supplier contact info',
    fields: VENDOR_FIELDS,
    required: VENDOR_REQUIRED,
    aliases: VENDOR_ALIASES,
    endpoint: '/api/import/vendors',
    formatHint: 'name, contact, phone, email, address, city, province, postalCode, notes',
    skipNote: 'Skipped rows already existed in the database (matched by name or phone number).',
    blankFilter: (r) => !!(r.name),
  },
};

// ── Component ───────────────────────────────────────────────────────────────
export function ImportModal({ isOpen, onClose }: Props) {
  const [step, setStep] = useState<Step>('select');
  const [importType, setImportType] = useState<ImportType>('customers');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileError, setFileError] = useState('');
  const [importError, setImportError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const meta = TYPE_META[importType];

  const reset = () => {
    setStep('select');
    setHeaders([]); setRawRows([]); setMapping({}); setFileName('');
    setResult(null); setLoading(false);
    setFileError(''); setImportError('');
  };

  const handleClose = () => { reset(); onClose(); };

  // ── File handling ──────────────────────────────────────────────────────
  const processFile = (file: File) => {
    setFileError('');
    if (!file.name.endsWith('.csv') && file.type !== 'text/csv' && file.type !== 'text/plain') {
      setFileError('Please upload a .csv file. Other file types are not supported.');
      return;
    }
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const { headers: h, rows: r } = parseCsv(text);
      if (h.length === 0) {
        setFileError('Could not read the CSV — make sure the file has a header row and is not empty.');
        return;
      }
      setHeaders(h);
      setRawRows(r);
      setMapping(autoMap(h, meta.aliases));
      setStep('preview');
    };
    reader.readAsText(file);
  };

  // ── Build mapped rows for import ───────────────────────────────────────
  const buildRows = () =>
    rawRows.map(row => {
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        const field = mapping[h];
        if (field) obj[field] = (row[i] ?? '').trim();
      });
      return obj;
    }).filter(meta.blankFilter);

  const missingRequired = meta.required.filter(
    f => !Object.values(mapping).includes(f)
  );

  // ── Import ─────────────────────────────────────────────────────────────
  const doImport = async () => {
    setImportError('');
    setLoading(true);
    try {
      const rows = buildRows();
      const res = await fetch(meta.endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rows),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(err.error ?? `Server error ${res.status}`);
      }
      const data = await res.json() as ImportResult;
      setResult(data);
      setStep('result');
    } catch (err) {
      setImportError(
        err instanceof Error && err.message
          ? `Import failed: ${err.message}. Please check your file and try again.`
          : 'Import failed — please check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────
  const previewRows = rawRows.slice(0, 5);
  const mappedCount = buildRows().length;

  return (
    <CenteredModal isOpen={isOpen} onClose={handleClose} title="📥 Import Data">
      <div className="min-w-[680px] max-w-[780px] p-4 flex flex-col gap-5">

        {/* ── Step 1: Type selection ───────────────────────────────────── */}
        {step === 'select' && (
          <>
            <p className="text-bff-muted text-sm">Choose the type of data you want to import from a CSV file.</p>
            <div className="grid grid-cols-3 gap-3">
              {([
                { key: 'customers' as ImportType },
                { key: 'vendors'   as ImportType },
                { key: null, icon: '📋', label: 'Other', sub: 'Choose Customers or Vendors' },
              ] as Array<{ key: ImportType | null; icon?: string; label?: string; sub?: string }>).map(opt => {
                if (opt.key === null) {
                  return (
                    <div
                      key="other"
                      className="card border-2 p-4 flex flex-col items-center gap-2 text-center opacity-40 cursor-not-allowed border-bff-border"
                    >
                      <span className="text-3xl">{opt.icon}</span>
                      <div className="font-semibold text-bff-text text-sm">{opt.label}</div>
                      <div className="text-xs text-bff-muted">{opt.sub}</div>
                    </div>
                  );
                }
                const m = TYPE_META[opt.key];
                const isSelected = importType === opt.key;
                return (
                  <div
                    key={opt.key}
                    onClick={() => setImportType(opt.key!)}
                    className={`card border-2 p-4 flex flex-col items-center gap-2 text-center cursor-pointer transition-all
                      ${isSelected
                        ? 'border-bff-accent bg-lime-50 shadow-md'
                        : 'border-bff-border hover:border-bff-accent hover:shadow-md'}`}
                  >
                    <span className="text-3xl">{m.icon}</span>
                    <div className="font-semibold text-bff-text text-sm">{m.label}</div>
                    <div className="text-xs text-bff-muted">{m.sub}</div>
                  </div>
                );
              })}
            </div>

            {/* Format hint */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-700">
              <strong>CSV format for {meta.label}:</strong>{' '}
              <code className="bg-blue-100 px-1 rounded">{meta.formatHint}</code>
              <br />Column names are flexible — common variations are recognised automatically.
            </div>

            {/* File error */}
            {fileError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-sm font-semibold text-red-700 flex items-center gap-2"
              >
                <span className="shrink-0">✕</span>
                <span className="flex-1">{fileError}</span>
                <button
                  onClick={() => setFileError('')}
                  className="ml-auto text-red-400 hover:text-red-600 font-bold shrink-0"
                  aria-label="Dismiss error"
                >×</button>
              </div>
            )}

            {/* File drop zone */}
            <div
              className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer transition-all
                ${dragOver ? 'border-bff-accent bg-lime-50' : 'border-bff-border hover:border-bff-accent hover:bg-gray-50'}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault(); setDragOver(false);
                const file = e.dataTransfer.files[0];
                if (file) processFile(file);
              }}
            >
              <span className="text-4xl">📂</span>
              <div className="text-center">
                <p className="font-semibold text-bff-text text-sm">Drop your CSV file here</p>
                <p className="text-bff-muted text-xs mt-1">or click to browse</p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv,text/plain"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) processFile(f); }}
              />
            </div>
          </>
        )}

        {/* ── Step 2: Preview & column mapping ────────────────────────── */}
        {step === 'preview' && (
          <>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-bff-text text-sm">📄 {fileName}</p>
                <p className="text-bff-muted text-xs">{rawRows.length} data rows detected · importing as <strong>{meta.label}</strong></p>
              </div>
              <button onClick={reset} className="text-xs text-bff-muted hover:text-bff-text underline">
                ← Change file
              </button>
            </div>

            {/* Column mapping */}
            <div>
              <h3 className="text-xs font-semibold text-bff-muted uppercase tracking-widest mb-2">Column Mapping</h3>
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {headers.map(h => (
                  <div key={h} className="flex items-center gap-2 bg-bff-surface-2 rounded-lg px-3 py-2">
                    <span className="text-xs text-bff-muted w-28 truncate" title={h}>{h}</span>
                    <span className="text-bff-muted text-xs">→</span>
                    <select
                      className="flex-1 text-xs bg-white border border-bff-border rounded px-1 py-0.5 text-bff-text"
                      value={mapping[h] ?? ''}
                      onChange={e => setMapping(m => ({ ...m, [h]: e.target.value }))}
                    >
                      <option value="">(skip)</option>
                      {meta.fields.map(f => (
                        <option key={f.key} value={f.key}>{f.label}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {missingRequired.length > 0 && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-700">
                ⚠️ Required columns not yet mapped:{' '}
                <strong>{missingRequired.map(f => meta.fields.find(x => x.key === f)?.label).join(', ')}</strong>.
                Map them above or the import will fail.
              </div>
            )}

            {/* Data preview */}
            <div>
              <h3 className="text-xs font-semibold text-bff-muted uppercase tracking-widest mb-2">
                Preview (first {Math.min(5, previewRows.length)} rows)
              </h3>
              <div className="overflow-x-auto rounded-xl border border-bff-border">
                <table className="text-xs w-full">
                  <thead className="bg-bff-surface-2">
                    <tr>
                      {headers.map(h => (
                        <th key={h} className="px-3 py-2 text-left text-bff-muted font-medium whitespace-nowrap">
                          {h}
                          {mapping[h] && <span className="ml-1 text-bff-accent">→{mapping[h]}</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row, i) => (
                      <tr key={i} className="border-t border-bff-border">
                        {row.map((cell, j) => (
                          <td key={j} className="px-3 py-1.5 text-bff-text max-w-[150px] truncate" title={cell}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Import error */}
            {importError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-sm font-semibold text-red-700 flex items-center gap-2"
              >
                <span className="shrink-0">✕</span>
                <span className="flex-1">{importError}</span>
                <button
                  onClick={() => setImportError('')}
                  className="ml-auto text-red-400 hover:text-red-600 font-bold shrink-0"
                  aria-label="Dismiss error"
                >×</button>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-1">
              <button onClick={handleClose} className="btn-secondary px-6">Cancel</button>
              <button
                onClick={doImport}
                disabled={loading || missingRequired.length > 0}
                className="btn-primary px-6 disabled:opacity-50"
              >
                {loading ? 'Importing…' : `Import ${mappedCount} ${meta.label}`}
              </button>
            </div>
          </>
        )}

        {/* ── Step 3: Result ───────────────────────────────────────────── */}
        {step === 'result' && result && (
          <div className="flex flex-col items-center gap-5 py-2">
            <span className="text-5xl">{result.inserted > 0 ? '✅' : '⚠️'}</span>
            <div className="grid grid-cols-3 gap-4 w-full">
              {[
                { label: 'Imported',   value: result.inserted,      color: 'text-green-600' },
                { label: 'Skipped',    value: result.skipped,       color: 'text-amber-500' },
                { label: 'Errors',     value: result.errors.length, color: 'text-red-500'   },
              ].map(s => (
                <div key={s.label} className="card border border-bff-border p-4 text-center">
                  <div className={`text-3xl font-bold ${s.color}`}>{s.value}</div>
                  <div className="text-xs text-bff-muted mt-1">{s.label}</div>
                </div>
              ))}
            </div>

            <p className="text-xs text-bff-muted text-center">{meta.skipNote}</p>

            {result.errors.length > 0 && (
              <div className="w-full bg-red-50 border border-red-200 rounded-xl p-3 max-h-36 overflow-y-auto">
                <p className="text-xs font-semibold text-red-700 mb-2">Errors</p>
                {result.errors.map((e, i) => (
                  <p key={i} className="text-xs text-red-600">{e}</p>
                ))}
              </div>
            )}

            <div className="flex gap-3">
              <button onClick={reset} className="btn-secondary px-6">Import Another File</button>
              <button onClick={handleClose} className="btn-primary px-6">Done</button>
            </div>
          </div>
        )}
      </div>
    </CenteredModal>
  );
}
