import React, { useEffect, useRef, useState } from 'react';

interface AddressParts {
  street: string;
  city: string;
  province: string;
  postalCode: string;
}

interface Props {
  value: string;
  onChange: (raw: string) => void;
  onSelect: (parts: AddressParts) => void;
  inputClass?: string;
  placeholder?: string;
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  address: {
    house_number?: string;
    road?: string;
    neighbourhood?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country_code?: string;
  };
}

/** Province name → 2-letter code */
const PROVINCE_CODES: Record<string, string> = {
  ontario: 'ON', quebec: 'QC', 'british columbia': 'BC', alberta: 'AB',
  manitoba: 'MB', saskatchewan: 'SK', 'nova scotia': 'NS',
  'new brunswick': 'NB', 'newfoundland and labrador': 'NL',
  'prince edward island': 'PE', 'northwest territories': 'NT',
  nunavut: 'NU', yukon: 'YT',
  // US states (fallback)
  california: 'CA', texas: 'TX', 'new york': 'NY', florida: 'FL',
};

function toProvinceCode(state = ''): string {
  const lower = state.toLowerCase();
  return PROVINCE_CODES[lower] ?? state.slice(0, 2).toUpperCase();
}

function parseNominatim(r: NominatimResult): AddressParts {
  const a = r.address;
  const streetParts = [a.house_number, a.road].filter(Boolean);
  const street = streetParts.join(' ') || r.display_name.split(',')[0] || '';
  const city   = a.city ?? a.town ?? a.village ?? a.suburb ?? a.county ?? '';
  const province = toProvinceCode(a.state);
  const postalCode = (a.postcode ?? '').replace(/\s+/g, ' ').toUpperCase();
  return { street, city, province, postalCode };
}

export function AddressAutocomplete({ value, onChange, onSelect, inputClass = '', placeholder }: Props) {
  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Fetch suggestions when value changes
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length < 4) { setSuggestions([]); setOpen(false); return; }

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          q: value,
          format: 'json',
          addressdetails: '1',
          limit: '6',
          countrycodes: 'ca',   // Canada first
        });
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?${params}`,
          { headers: { 'Accept-Language': 'en', 'User-Agent': 'BestFootForwardPOS/1.0' } }
        );
        const data: NominatimResult[] = await res.json();
        // Filter to results that have a road (actual street addresses)
        const filtered = data.filter(r => r.address.road);
        setSuggestions(filtered);
        setOpen(filtered.length > 0);
        setActiveIdx(-1);
      } catch {
        setSuggestions([]); setOpen(false);
      } finally {
        setLoading(false);
      }
    }, 400);

    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [value]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const pickSuggestion = (r: NominatimResult) => {
    const parts = parseNominatim(r);
    onChange(parts.street);
    onSelect(parts);
    setSuggestions([]); setOpen(false); setActiveIdx(-1);
  };

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, -1));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      pickSuggestion(suggestions[activeIdx]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  // Format label: show house+road as bold, rest smaller
  const formatLabel = (r: NominatimResult) => {
    const parts = parseNominatim(r);
    const rest = r.display_name
      .split(',')
      .slice(streetParts(r).length)
      .join(',')
      .trim();
    return { main: parts.street, sub: rest };
  };

  const streetParts = (r: NominatimResult) => {
    const a = r.address;
    return [a.house_number, a.road].filter(Boolean);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <input
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyDown={handleKey}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          className={inputClass}
          placeholder={placeholder ?? '123 Main St'}
          autoComplete="off"
        />
        {loading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="w-4 h-4 border-2 border-bff-accent border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-bff-border rounded-xl shadow-lg overflow-hidden max-h-64 overflow-y-auto">
          {suggestions.map((r, i) => {
            const { main, sub } = formatLabel(r);
            return (
              <li
                key={r.place_id}
                className={`px-4 py-3 cursor-pointer flex flex-col gap-0.5 border-b border-bff-border last:border-0
                  ${i === activeIdx ? 'bg-lime-50' : 'hover:bg-gray-50'}`}
                onMouseDown={() => pickSuggestion(r)}
                onMouseEnter={() => setActiveIdx(i)}
              >
                <span className="text-sm font-medium text-bff-text">{main}</span>
                {sub && <span className="text-xs text-bff-muted truncate">{sub}</span>}
              </li>
            );
          })}
          <li className="px-4 py-1.5 bg-gray-50 border-t border-bff-border">
            <span className="text-[10px] text-bff-muted">Powered by OpenStreetMap</span>
          </li>
        </ul>
      )}
    </div>
  );
}
