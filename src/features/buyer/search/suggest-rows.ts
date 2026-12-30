/**
 * What the search box offers while it has focus — PURE (tested). Typed (two
 * letters or more): the API's suggestions, then matching recent searches. Empty
 * box: recent searches, trending searches, popular stones near the buyer.
 * Source: `GET /api/recommend/suggest` (the web's `useSuggestBox`).
 */
import { matchingRecent } from './recent-searches';

export type SuggestKind = 'category' | 'stone' | 'brand';
export interface SuggestItem {
  kind: SuggestKind;
  /** The text to search for. */
  label: string;
  /** Ready-to-show stock line ("21 listings · 11 in Rawalpindi"). */
  sub?: string | null;
}
export interface SuggestResponse {
  items?: SuggestItem[] | null;
  trending?: string[] | null;
  popular?: SuggestItem[] | null;
}

export type SuggestRowKind = SuggestKind | 'recent' | 'trending' | 'popular';
export interface SuggestRow {
  kind: SuggestRowKind;
  label: string;
  sub: string;
}
export interface SuggestGroup {
  key: 'matches' | 'recent' | 'trending' | 'popular';
  /** '' = no heading (the typed matches). */
  title: string;
  rows: SuggestRow[];
}

export const MIN_SUGGEST_LENGTH = 2;
const lower = (v: string): string => v.trim().toLowerCase();
const KIND_PREFIX: Record<SuggestKind, string> = { category: 'Material', brand: 'Brand', stone: '' };
const isKind = (v: unknown): v is SuggestKind => v === 'category' || v === 'stone' || v === 'brand';

const itemRows = (items: readonly SuggestItem[] | null | undefined, kind: (item: SuggestItem) => SuggestRowKind, taken: Set<string>): SuggestRow[] => {
  const rows: SuggestRow[] = [];
  for (const item of items ?? []) {
    const label = typeof item?.label === 'string' ? item.label.trim() : '';
    if (!label || taken.has(lower(label))) continue;
    taken.add(lower(label));
    const prefix = isKind(item.kind) ? KIND_PREFIX[item.kind] : '';
    rows.push({ kind: kind(item), label, sub: [prefix, item.sub ?? ''].filter(Boolean).join(' · ') });
  }
  return rows;
};

export const suggestGroups = (input: { typed: string; city: string; recents: readonly string[]; data: SuggestResponse | null | undefined; suggest: boolean }): SuggestGroup[] => {
  const typed = input.typed.trim();
  const taken = new Set<string>();
  const groups: SuggestGroup[] = [];
  const recents = matchingRecent(input.recents, typed).map((label): SuggestRow => ({ kind: 'recent', label, sub: '' }));

  if (typed.length >= MIN_SUGGEST_LENGTH) {
    for (const row of recents) taken.add(lower(row.label));
    taken.add(lower(typed));
    const matches = input.suggest ? itemRows(input.data?.items, (item) => (isKind(item.kind) ? item.kind : 'stone'), taken) : [];
    if (matches.length) groups.push({ key: 'matches', title: '', rows: matches });
    if (recents.length) groups.push({ key: 'recent', title: 'Recent searches', rows: recents });
    return groups;
  }

  if (recents.length) groups.push({ key: 'recent', title: 'Recent searches', rows: recents });
  if (!input.suggest) return groups;
  for (const row of recents) taken.add(lower(row.label));
  const trending: SuggestRow[] = [];
  for (const term of input.data?.trending ?? []) {
    const label = typeof term === 'string' ? term.trim() : '';
    if (!label || taken.has(lower(label))) continue;
    taken.add(lower(label));
    trending.push({ kind: 'trending', label, sub: '' });
  }
  if (trending.length) groups.push({ key: 'trending', title: 'Trending', rows: trending });
  // A stone may be both trending and popular — the popular row carries the stock line, so it is kept.
  const popular = itemRows(input.data?.popular, () => 'popular', new Set(recents.map((row) => lower(row.label))));
  if (popular.length) groups.push({ key: 'popular', title: input.city ? `Popular near ${input.city}` : 'Popular stones', rows: popular });
  return groups;
};
