/**
 * Recent searches — PURE (tested). The last few keywords a buyer searched,
 * newest first, kept on the device only (`recent-store.ts`).
 */
export const RECENT_LIMIT = 8;
const MAX_LENGTH = 60;

const clean = (term: string): string => term.replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH);
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** Adds a keyword on top; a repeat moves up instead of duplicating; one-letter terms are not kept. */
export const addRecent = (list: readonly string[], term: string, limit: number = RECENT_LIMIT): string[] => {
  const value = clean(term);
  if (value.length < 2) return [...list];
  return [value, ...list.filter((t) => !same(t, value))].slice(0, limit);
};

export const removeRecent = (list: readonly string[], term: string): string[] => list.filter((t) => !same(t, clean(term)));

/** Storage → list. Anything unreadable is "no history". */
export const parseRecent = (raw: string | null | undefined, limit: number = RECENT_LIMIT): string[] => {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.reduce<string[]>((list, item) => (typeof item === 'string' && clean(item).length >= 2 && !list.some((t) => same(t, clean(item))) ? [...list, clean(item)] : list), []).slice(0, limit);
  } catch {
    return [];
  }
};

export const serializeRecent = (list: readonly string[]): string => JSON.stringify(list.slice(0, RECENT_LIMIT));

/** Recents that match what is being typed (all of them while the box is empty). */
export const matchingRecent = (list: readonly string[], typed: string): string[] => {
  const needle = clean(typed).toLowerCase();
  return needle ? list.filter((t) => t.toLowerCase().includes(needle) && t.toLowerCase() !== needle) : [...list];
};
