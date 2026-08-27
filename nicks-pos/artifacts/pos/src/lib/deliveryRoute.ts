export type RouteStop = {
  ticketId: number;
  ticketNo: string;
  customerName: string;
  address: string;
  city: string;
  phone: string;
  status: string;
  readyDate?: string | null;
  pieces: number;
  total: number;
};

const STORAGE_KEY = 'bff-delivery-route';

export function loadRouteOrder(): number[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as number[];
    return Array.isArray(parsed) ? parsed.filter((id) => Number.isFinite(id)) : [];
  } catch {
    return [];
  }
}

export function saveRouteOrder(ids: number[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
}

export function sortStops(stops: RouteStop[], order: number[]): RouteStop[] {
  const rank = new Map(order.map((id, index) => [id, index]));
  return [...stops].sort((a, b) => {
    const ra = rank.get(a.ticketId);
    const rb = rank.get(b.ticketId);
    if (ra == null && rb == null) return a.customerName.localeCompare(b.customerName);
    if (ra == null) return 1;
    if (rb == null) return -1;
    return ra - rb;
  });
}

export function formatStopAddress(stop: RouteStop): string {
  return [stop.address, stop.city].filter(Boolean).join(', ') || 'No address on file';
}
