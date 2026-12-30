/**
 * Machinery feed filters — ONE model for the route's query params (the buyer
 * site's URL: /machinery?type=bridge_saw&condition=used&origin=pk&currency=PKR
 * &minPrice=…&maxPrice=…), the screen state and the API query. Pure — tested
 * in filters.test.ts. The category and the city are the PATH
 * (/machinery/<category>/<city>), never a filter here.
 *
 * The machinery feed has no sort parameter (PKR listings first, then newest).
 */
import {
  MACHINERY_CATEGORIES,
  MACHINERY_CONDITIONS,
  MACHINERY_CURRENCIES,
  MACHINERY_TYPES,
  MACHINERY_TYPE_SLUGS,
  machineTypeLabel,
  typeBelongsToCategory,
  type MachineType,
  type MachineryCategory,
  type MachineryCondition,
  type MachineryCurrency,
} from '@shared/machinery-schema';

import { idFromSlug, oneParam, positiveInt, type RouteParams } from './common/slug';

export type MachineryOrigin = 'pk' | 'international';

export interface MachineryFilters {
  q?: string;
  type?: string;
  condition?: MachineryCondition;
  origin?: MachineryOrigin;
  minPrice?: number;
  maxPrice?: number;
  /** Only meaningful with a price range (a range lives inside ONE currency; default PKR). */
  currency?: MachineryCurrency;
}

/** The params the model reads — a change of any of them re-seeds the screen. */
export const MACHINERY_FILTER_KEYS = ['q', 'type', 'condition', 'origin', 'minPrice', 'maxPrice', 'currency'] as const;

export const ORIGIN_LABELS: Record<MachineryOrigin, string> = { pk: 'Pakistan', international: 'International' };
export const CONDITION_LABELS: Record<MachineryCondition, string> = { new: 'New', used: 'Used' };

const PRICE_MAX = 2_000_000_000;

export const isMachineryCategory = (v: unknown): v is MachineryCategory => typeof v === 'string' && (MACHINERY_CATEGORIES as readonly string[]).includes(v);

/** Route params → filters. Unknown values are dropped, never passed on. */
export const parseMachineryFilters = (params: RouteParams): MachineryFilters => {
  const f: MachineryFilters = {};
  const q = oneParam(params, 'q').slice(0, 60);
  if (q) f.q = q;
  const type = oneParam(params, 'type');
  if (MACHINERY_TYPE_SLUGS.includes(type)) f.type = type;
  const condition = oneParam(params, 'condition');
  if ((MACHINERY_CONDITIONS as readonly string[]).includes(condition)) f.condition = condition as MachineryCondition;
  const origin = oneParam(params, 'origin');
  if (origin === 'pk' || origin === 'international') f.origin = origin;
  const min = positiveInt(oneParam(params, 'minPrice'), PRICE_MAX);
  const max = positiveInt(oneParam(params, 'maxPrice'), PRICE_MAX);
  if (min) f.minPrice = min;
  if (max) f.maxPrice = max;
  const currency = oneParam(params, 'currency');
  if ((min || max) && (MACHINERY_CURRENCIES as readonly string[]).includes(currency)) f.currency = currency as MachineryCurrency;
  return f;
};

/** Filters → the query-string object of a link (the same keys the site uses); empty values omitted. */
export const machineryFilterParams = (f: MachineryFilters): Record<string, string> => {
  const out: Record<string, string> = {};
  if (f.q?.trim()) out.q = f.q.trim();
  if (f.type) out.type = f.type;
  if (f.condition) out.condition = f.condition;
  if (f.origin) out.origin = f.origin;
  if (f.minPrice) out.minPrice = String(f.minPrice);
  if (f.maxPrice) out.maxPrice = String(f.maxPrice);
  if ((f.minPrice || f.maxPrice) && f.currency) out.currency = f.currency;
  return out;
};

export interface MachineryScope {
  category?: MachineryCategory | null;
  /** City NAME (resolved from the slug). */
  city?: string | null;
}

/** Filters + the page's scope → `GET /api/machinery/feed` query (page / limit added by the caller). */
export const machineryFeedQuery = (f: MachineryFilters, scope: MachineryScope = {}): Record<string, string | number> => {
  const q: Record<string, string | number> = {};
  if (scope.category) q.category = scope.category;
  if (scope.city?.trim()) q.city = scope.city.trim();
  if (f.q?.trim()) q.q = f.q.trim().slice(0, 60);
  // A type of another category would always answer nothing — drop it on a category page.
  if (f.type && (!scope.category || typeBelongsToCategory(f.type, scope.category))) q.type = f.type;
  if (f.condition) q.condition = f.condition;
  if (f.origin) q.origin = f.origin;
  if (f.minPrice || f.maxPrice) {
    if (f.minPrice) q.minPrice = f.minPrice;
    if (f.maxPrice) q.maxPrice = f.maxPrice;
    q.currency = f.currency ?? 'PKR';
  }
  return q;
};

/** How many filters the buyer chose (the search text and a price range each count once). */
export const machineryFilterCount = (f: MachineryFilters): number => [f.q?.trim(), f.type, f.condition, f.origin, f.minPrice || f.maxPrice].filter(Boolean).length;

export const hasMachineryFilters = (f: MachineryFilters): boolean => machineryFilterCount(f) > 0;

/** Types offered in the filter: the category's (or all), without the legacy consumables unless one is selected. */
export const machineryTypeOptions = (category: MachineryCategory | null | undefined, selected?: string | null): MachineType[] =>
  (category ? MACHINERY_TYPES[category] : MACHINERY_CATEGORIES.flatMap((c) => MACHINERY_TYPES[c])).filter((t) => !t.legacy || t.slug === selected);

export type MachineryChipKey = 'type' | 'origin' | 'price';

/** Short labels of the active filters that have no quick chip of their own — shown above the feed. */
export const machineryFilterChips = (f: MachineryFilters): { key: MachineryChipKey; label: string }[] => {
  const chips: { key: MachineryChipKey; label: string }[] = [];
  if (f.type) chips.push({ key: 'type', label: machineTypeLabel(f.type) ?? f.type });
  if (f.origin) chips.push({ key: 'origin', label: ORIGIN_LABELS[f.origin] });
  if (f.minPrice || f.maxPrice) {
    const cur = f.currency ?? 'PKR';
    const n = (v: number) => v.toLocaleString('en-US');
    chips.push({ key: 'price', label: f.minPrice && f.maxPrice ? `${cur} ${n(f.minPrice)} – ${n(f.maxPrice)}` : f.minPrice ? `From ${cur} ${n(f.minPrice)}` : `Up to ${cur} ${n(f.maxPrice ?? 0)}` });
  }
  return chips;
};

/** Removes one chip's filter. */
export const withoutMachineryFilter = (f: MachineryFilters, key: MachineryChipKey): MachineryFilters => {
  const next = { ...f };
  if (key === 'price') {
    delete next.minPrice;
    delete next.maxPrice;
    delete next.currency;
  } else delete next[key];
  return next;
};

/* ───────── /machinery/[slug] — a category page or a machine ───────── */

export type MachinerySlugTarget = { kind: 'category'; category: MachineryCategory } | { kind: 'detail'; id: string } | null;

/** The site's rule: a category key → the category landing; a slug ending in a 24-hex id → the machine. */
export const machinerySlugTarget = (slug: string | string[] | null | undefined): MachinerySlugTarget => {
  const s = String((Array.isArray(slug) ? slug[0] : slug) ?? '').trim();
  if (isMachineryCategory(s)) return { kind: 'category', category: s };
  const id = idFromSlug(s);
  return id ? { kind: 'detail', id } : null;
};
