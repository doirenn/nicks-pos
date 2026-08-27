import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { sweepStaleDrafts, saveOrderDraft } from '../index';

const PREFIX = 'pos:orderDraft';
const MS_24H = 24 * 60 * 60 * 1000;

// Helpers
function setDraft(key: string, value: object) {
  localStorage.setItem(key, JSON.stringify(value));
}

function freshSavedAt() {
  return Date.now() - 1000; // 1 second ago
}

function staleSavedAt() {
  return Date.now() - MS_24H - 1; // just past the 24-hour limit
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('sweepStaleDrafts — legacy key removal', () => {
  it('removes the bare "pos:orderDraft" key (no suffix)', () => {
    localStorage.setItem(PREFIX, JSON.stringify({ customerId: 1, items: [] }));
    sweepStaleDrafts();
    expect(localStorage.getItem(PREFIX)).toBeNull();
  });

  it('does not remove an unrelated key', () => {
    localStorage.setItem('pos:someOtherKey', 'data');
    sweepStaleDrafts();
    expect(localStorage.getItem('pos:someOtherKey')).toBe('data');
  });
});

describe('sweepStaleDrafts — age-based expiry (no activeUserIds)', () => {
  it('keeps a fresh draft when no roster is provided', () => {
    setDraft(`${PREFIX}:42`, { customerId: 5, items: [], savedAt: freshSavedAt() });
    sweepStaleDrafts();
    expect(localStorage.getItem(`${PREFIX}:42`)).not.toBeNull();
  });

  it('removes a draft older than 24 hours', () => {
    setDraft(`${PREFIX}:42`, { customerId: 5, items: [], savedAt: staleSavedAt() });
    sweepStaleDrafts();
    expect(localStorage.getItem(`${PREFIX}:42`)).toBeNull();
  });

  it('removes a draft whose savedAt field is missing', () => {
    setDraft(`${PREFIX}:42`, { customerId: 5, items: [] }); // no savedAt
    sweepStaleDrafts();
    expect(localStorage.getItem(`${PREFIX}:42`)).toBeNull();
  });

  it('removes a corrupt (non-JSON) draft entry', () => {
    localStorage.setItem(`${PREFIX}:99`, 'not-valid-json{{{');
    sweepStaleDrafts();
    expect(localStorage.getItem(`${PREFIX}:99`)).toBeNull();
  });
});

describe('sweepStaleDrafts — active roster filtering', () => {
  it('keeps a fresh draft for a user in the active roster', () => {
    setDraft(`${PREFIX}:1`, { customerId: 5, items: [], savedAt: freshSavedAt() });
    sweepStaleDrafts(new Set([1, 2]));
    expect(localStorage.getItem(`${PREFIX}:1`)).not.toBeNull();
  });

  it('removes a draft for a user NOT in the active roster (deleted staff)', () => {
    setDraft(`${PREFIX}:7`, { customerId: 5, items: [], savedAt: freshSavedAt() });
    sweepStaleDrafts(new Set([1, 2])); // user 7 not in roster
    expect(localStorage.getItem(`${PREFIX}:7`)).toBeNull();
  });

  it('removes a stale draft even if the user IS in the active roster', () => {
    setDraft(`${PREFIX}:1`, { customerId: 5, items: [], savedAt: staleSavedAt() });
    sweepStaleDrafts(new Set([1]));
    expect(localStorage.getItem(`${PREFIX}:1`)).toBeNull();
  });

  it('handles an empty active roster — removes all per-user drafts', () => {
    setDraft(`${PREFIX}:1`, { customerId: 5, items: [], savedAt: freshSavedAt() });
    setDraft(`${PREFIX}:2`, { customerId: 6, items: [], savedAt: freshSavedAt() });
    sweepStaleDrafts(new Set()); // no active users
    expect(localStorage.getItem(`${PREFIX}:1`)).toBeNull();
    expect(localStorage.getItem(`${PREFIX}:2`)).toBeNull();
  });

  it('ignores keys with non-numeric suffixes', () => {
    localStorage.setItem(`${PREFIX}:alice`, 'something');
    sweepStaleDrafts(new Set([1]));
    expect(localStorage.getItem(`${PREFIX}:alice`)).toBe('something');
  });
});

describe('sweepStaleDrafts — storage error resilience', () => {
  it('does not throw when localStorage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });
    // Should not throw
    expect(() => sweepStaleDrafts()).not.toThrow();
  });
});

describe('saveOrderDraft integration', () => {
  it('saved draft survives sweep for active user within 24 h', () => {
    saveOrderDraft(1, 5, []);
    sweepStaleDrafts(new Set([1]));
    expect(localStorage.getItem(`${PREFIX}:1`)).not.toBeNull();
  });

  it('saved draft is removed for a deleted user', () => {
    saveOrderDraft(99, 5, []);
    sweepStaleDrafts(new Set([1, 2])); // user 99 not active
    expect(localStorage.getItem(`${PREFIX}:99`)).toBeNull();
  });
});
