import type { UseQueryOptions } from '@tanstack/react-query';

/**
 * Orval types `UseQueryOptions` with a required `queryKey`, but generated
 * hooks fill the key at runtime. This assertion keeps call sites honest about
 * `enabled` without overriding the generated key (which would poison the cache).
 */
export function q<T extends { enabled?: boolean }>(opts: T): T & Pick<UseQueryOptions, 'queryKey'> {
  return opts as T & Pick<UseQueryOptions, 'queryKey'>;
}
