export type PriceCode = {
  code: string;
  label: string;
  service: 'R' | 'A' | 'S' | 'D';
  price: number;
};

const STORAGE_KEY = 'bff-price-codes';

export const DEFAULT_PRICE_CODES: PriceCode[] = [
  { code: 'R-HEEL', label: 'Heel replacement', service: 'R', price: 28 },
  { code: 'R-SOLE', label: 'Half sole', service: 'R', price: 65 },
  { code: 'R-TIP', label: 'Toe tip', service: 'R', price: 18 },
  { code: 'A-ZIP', label: 'Zipper repair', service: 'A', price: 35 },
  { code: 'A-STRETCH', label: 'Stretch', service: 'A', price: 22 },
  { code: 'S-SHINE', label: 'Shine & clean', service: 'S', price: 15 },
  { code: 'S-COND', label: 'Condition leather', service: 'S', price: 20 },
  { code: 'D-CLEAN', label: 'Deep clean / reconditioning', service: 'D', price: 45 },
];

export function loadPriceCodes(): PriceCode[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PRICE_CODES;
    const parsed = JSON.parse(raw) as PriceCode[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PRICE_CODES;
    return parsed.filter(
      (row) =>
        typeof row.code === 'string' &&
        typeof row.label === 'string' &&
        typeof row.price === 'number' &&
        ['R', 'A', 'S', 'D'].includes(row.service),
    );
  } catch {
    return DEFAULT_PRICE_CODES;
  }
}

export function savePriceCodes(codes: PriceCode[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(codes));
}
