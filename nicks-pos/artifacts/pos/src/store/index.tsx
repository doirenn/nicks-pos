import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, Customer, Ticket, TicketItem } from '@workspace/api-client-react';

export type { User, Customer, Ticket, TicketItem };

const ROUTE_KEY = 'pos:lastRoute';

// ── localStorage helpers (route persistence) ──────────────────────────────────

export function saveLastRoute(path: string): void {
  try {
    // Don't save login/root as the "last" route
    if (path && path !== '/' && path !== '/login') {
      localStorage.setItem(ROUTE_KEY, path);
    }
  } catch {
    // Ignore quota / private-browsing errors
  }
}

export function loadLastRoute(): string {
  try {
    return localStorage.getItem(ROUTE_KEY) ?? '/home';
  } catch {
    return '/home';
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(ROUTE_KEY);
  } catch {
    // Ignore
  }
}

// ── Order draft persistence ───────────────────────────────────────────────────

const DRAFT_KEY_PREFIX = 'pos:orderDraft';

function draftKey(userId: number): string {
  return `${DRAFT_KEY_PREFIX}:${userId}`;
}

type OrderDraft = {
  customerId: number;
  items: TicketItem[];
  readyDate?: string;
  pieces?: string;
  technicianLocation?: string;
  savedAt?: number; // Unix ms timestamp
};

export type { OrderDraft };

const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Remove leftover draft keys from localStorage.
 *
 * Removes:
 * - The legacy shared key `pos:orderDraft` (no user-ID suffix).
 * - Any per-user key `pos:orderDraft:<id>` whose `savedAt` is older than
 *   DRAFT_MAX_AGE_MS (24 hours), matching the existing single-draft expiry policy.
 * - Any per-user key whose user ID is not present in `activeUserIds` (when
 *   provided), so drafts from deleted staff are cleaned up immediately.
 * - Corrupt/unparseable entries.
 *
 * @param activeUserIds  Set of user IDs currently in the staff roster. When
 *   omitted, only the age-based check and legacy-key removal are applied.
 */
export function sweepStaleDrafts(activeUserIds?: Set<number>): void {
  try {
    // 1. Remove legacy shared key (no suffix) if it still exists.
    localStorage.removeItem(DRAFT_KEY_PREFIX);

    // 2. Scan all keys for per-user draft entries to remove.
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      // Match per-user keys: "pos:orderDraft:<digits>"
      if (!key.startsWith(`${DRAFT_KEY_PREFIX}:`)) continue;
      const suffix = key.slice(DRAFT_KEY_PREFIX.length + 1);
      if (!/^\d+$/.test(suffix)) continue; // not a numeric userId suffix

      const userId = parseInt(suffix, 10);

      // Remove if the user is no longer in the active roster.
      if (activeUserIds !== undefined && !activeUserIds.has(userId)) {
        keysToRemove.push(key);
        continue;
      }

      try {
        const raw = localStorage.getItem(key);
        if (!raw) {
          keysToRemove.push(key);
          continue;
        }
        const draft = JSON.parse(raw) as Partial<OrderDraft>;
        // Remove if expired (savedAt missing or older than 24 h).
        if (
          draft.savedAt === undefined ||
          Date.now() - draft.savedAt > DRAFT_MAX_AGE_MS
        ) {
          keysToRemove.push(key);
        }
      } catch {
        // Corrupt entry — remove it.
        keysToRemove.push(key);
      }
    }

    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors (private-browsing mode, quota issues, etc.)
  }
}

export function saveOrderDraft(
  userId: number,
  customerId: number,
  items: TicketItem[],
  fields?: { readyDate?: string; pieces?: string; technicianLocation?: string }
): void {
  try {
    const draft: OrderDraft = { customerId, items, ...fields, savedAt: Date.now() };
    localStorage.setItem(draftKey(userId), JSON.stringify(draft));
  } catch {
    // Ignore quota / private-browsing errors
  }
}

export function loadOrderDraft(userId: number, customerId: number): OrderDraft | null {
  try {
    const key = draftKey(userId);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const draft = JSON.parse(raw) as OrderDraft;
    // Expire drafts older than 24 hours
    if (draft.savedAt !== undefined && Date.now() - draft.savedAt > DRAFT_MAX_AGE_MS) {
      localStorage.removeItem(key);
      return null;
    }
    if (draft.customerId !== customerId) return null;
    return draft;
  } catch {
    return null;
  }
}

export function clearOrderDraft(userId: number): void {
  try {
    localStorage.removeItem(draftKey(userId));
  } catch {
    // Ignore
  }
}

// ── Store ─────────────────────────────────────────────────────────────────────

type StoreState = {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  /** True once the initial /auth/me session probe has completed (success or failure). */
  sessionReady: boolean;
};

const StoreContext = createContext<StoreState | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [sessionReady, setSessionReady] = useState(false);

  // On first mount, check if a server-side session already exists so the user
  // doesn't have to re-enter their PIN after a page refresh.
  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: unknown) => {
        if (
          data &&
          typeof data === 'object' &&
          'id' in data &&
          'name' in data &&
          'role' in data
        ) {
          setCurrentUser(data as User);
        }
      })
      .catch(() => {
        // Network error or server down — stay on login
      })
      .finally(() => {
        setSessionReady(true);
      });
  }, []);

  return (
    <StoreContext.Provider value={{ currentUser, setCurrentUser, sessionReady }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (context === undefined) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
}
