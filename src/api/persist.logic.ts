/**
 * Pure rules of the on-disk query cache (tested). Only PUBLIC catalogue data
 * is written — never anything under `['private', role, …]` — so a phone that
 * starts without a connection still opens on the last feed it showed.
 */

/** First element of the query keys that may be stored. */
export const PERSISTED_ROOTS: readonly string[] = [
  'listings',
  'catalog',
  'mobile-config',
  'live-verticals',
  'stone',
  'machinery',
  'blocks',
  'furniture',
  'supplies',
  'services',
  'reviews',
];

export const SNAPSHOT_VERSION = 1;
/** Older snapshots are thrown away. */
export const SNAPSHOT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** A snapshot larger than this is not written (a very long browsing session). */
export const SNAPSHOT_MAX_BYTES = 1_500_000;

export const shouldPersistKey = (key: readonly unknown[]): boolean => typeof key[0] === 'string' && PERSISTED_ROOTS.includes(key[0]);

export interface Snapshot<S = unknown> {
  v: number;
  /** App version that wrote it — response shapes may change between versions. */
  app: string;
  at: number;
  state: S;
}

export const makeSnapshot = <S>(state: S, app: string, now: number): Snapshot<S> => ({ v: SNAPSHOT_VERSION, app, at: now, state });

/** The stored state, or null when the file is unreadable, from another app version, or too old. */
export const usableState = <S = unknown>(raw: string | null, app: string, now: number): S | null => {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<Snapshot<S>> | null;
    if (!data || typeof data !== 'object') return null;
    if (data.v !== SNAPSHOT_VERSION || data.app !== app) return null;
    if (typeof data.at !== 'number' || now - data.at > SNAPSHOT_MAX_AGE_MS || data.at > now + 60_000) return null;
    return data.state && typeof data.state === 'object' ? data.state : null;
  } catch {
    return null;
  }
};
