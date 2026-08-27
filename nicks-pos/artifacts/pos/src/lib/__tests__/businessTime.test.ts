import { describe, expect, it } from 'vitest';
import { businessMonth, torontoMonthBoundaries } from '../businessTime';

describe('Toronto reporting month boundaries', () => {
  it('keeps every August 2026 Toronto ticket in the August report', () => {
    const boundaries = torontoMonthBoundaries({ year: 2026, month: 7 });

    expect(boundaries.start.toISOString()).toBe('2026-08-01T04:00:00.000Z');
    expect(boundaries.end.toISOString()).toBe('2026-09-01T03:59:59.999Z');
    expect(businessMonth(new Date('2026-08-01T03:59:59.999Z'))).toEqual({ year: 2026, month: 6 });
    expect(businessMonth(new Date('2026-09-01T03:59:59.999Z'))).toEqual({ year: 2026, month: 7 });
  });

  it('uses the correct offset when daylight saving time changes', () => {
    const boundaries = torontoMonthBoundaries({ year: 2026, month: 2 });

    expect(boundaries.start.toISOString()).toBe('2026-03-01T05:00:00.000Z');
    expect(boundaries.end.toISOString()).toBe('2026-04-01T03:59:59.999Z');
  });
});