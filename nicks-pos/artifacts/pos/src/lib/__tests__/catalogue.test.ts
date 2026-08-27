import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICE_CODES } from '../priceCodes';
import { formatStopAddress, sortStops, type RouteStop } from '../deliveryRoute';

describe('price codes catalogue', () => {
  it('ships a starter labour list covering R/A/S/D', () => {
    const services = new Set(DEFAULT_PRICE_CODES.map((c) => c.service));
    expect(services).toEqual(new Set(['R', 'A', 'S', 'D']));
    expect(DEFAULT_PRICE_CODES.every((c) => c.price > 0)).toBe(true);
  });
});

describe('delivery route ordering', () => {
  const stops: RouteStop[] = [
    { ticketId: 2, ticketNo: 'B', customerName: 'Beta', address: '2 King', city: 'Toronto', phone: '', status: 'ready', pieces: 1, total: 10 },
    { ticketId: 1, ticketNo: 'A', customerName: 'Alpha', address: '1 Queen', city: 'Toronto', phone: '', status: 'ready', pieces: 1, total: 20 },
  ];

  it('honours a saved stop sequence', () => {
    expect(sortStops(stops, [2, 1]).map((s) => s.ticketId)).toEqual([2, 1]);
  });

  it('formats a printable address line', () => {
    expect(formatStopAddress(stops[1])).toBe('1 Queen, Toronto');
  });
});
