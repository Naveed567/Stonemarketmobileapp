/**
 * Search model — PURE (tested in search-model.test.ts). A port of the buyer
 * site's `search/search-model.ts`: ONE state object that round-trips through
 * the web URL (`/search?q=&city=&…`), the route params of the app's search
 * screen and the API query, so a web link opens here with the same filters.
 *
 *   city absent   → inherit the remembered city (`useCityStore`)
 *   city=all      → explicitly every city (the memory is kept)
 *   city=<name>   → that city (and the memory follows it)
 *   strict=1      → "<city> only": never fall back to all cities on zero results
 *
 * Unlike the web model, unknown filter values are dropped here (the app shows
 * every filter as a chip — a chip the API ignores would be a lie).
 */
import {
  ALL_APPLICATIONS,
  ALL_APPLICATION_LABELS,
  ALL_PRICE_UNITS,
  ALL_PRICE_UNIT_LABELS,
  PRODUCT_TYPE_LABELS,
  STONE_CATEGORIES,
  STONE_FINISHES,
  STONE_FORMS,
  isProductType,
} from '@shared/listing-schema';
import { STONE_COLOUR_LABELS, isStoneColour } from '@shared/stone-schema';

/** Search scopes: stone (default) and each live section with a keyword feed. */
export type Scope = 'stone' | 'machinery' | 'blocks' | 'supplies';
export const ALL_SCOPES: readonly Scope[] = ['stone', 'machinery', 'blocks', 'supplies'];
export type Sort = 'relevance' | 'price_asc' | 'price_desc' | 'newest';
export const SORTS: readonly Sort[] = ['relevance', 'price_asc', 'price_desc', 'newest'];
export const SORT_LABELS: Record<Sort, string> = {
  relevance: 'Relevance',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  newest: 'Newest',
};
export const SCOPE_LABELS: Record<Scope, string> = { stone: 'Stone', machinery: 'Machinery', blocks: 'Blocks', supplies: 'Supplies' };

export interface SearchState {
  q: string;
  scope: Scope;
  /** undefined = not in the link (inherit the memory); 'all' = explicitly everywhere. */
  city?: string;
  category?: string;
  application?: string;
  form?: string;
  finish?: string;
  minPrice?: string;
  maxPrice?: string;
  priceUnit?: string;
  /** Product type beyond the four forms (chips, stairs …) — `form` keeps slab / tile / block / finished_piece. */
  type?: string;
  colour?: string;
  /** Catalogue node slug — app links only (category screens open search with it); the web has no such parameter. */
  node?: string;
  strict?: boolean;
  /** undefined = relevance (never written to a link). */
  sort?: Sort;
}

/** Link order is stable and equal to the web's: newer keys are appended. */
export const FILTER_KEYS = ['category', 'application', 'form', 'finish', 'minPrice', 'maxPrice', 'priceUnit', 'type', 'colour'] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export const EMPTY_SEARCH: SearchState = { q: '', scope: 'stone' };

const has = (list: readonly string[], v: string): boolean => list.includes(v);
const omit = <T extends object, K extends keyof T>(obj: T, ...keys: K[]): Omit<T, K> => {
  const copy = { ...obj };
  for (const key of keys) delete copy[key];
  return copy;
};
const digits = (v: string): string | undefined => (/^\d{1,9}$/.test(v) ? String(parseInt(v, 10)) : undefined);

/** A filter value the API would act on, or undefined. */
export const validFilter = (key: FilterKey, raw: string | null | undefined): string | undefined => {
  const v = String(raw ?? '').trim();
  if (!v) return undefined;
  switch (key) {
    case 'category':
      return has(STONE_CATEGORIES, v) ? v : undefined;
    case 'application':
      return has(ALL_APPLICATIONS, v) ? v : undefined;
    case 'form':
      return has(STONE_FORMS, v) ? v : undefined;
    case 'finish':
      return has(STONE_FINISHES, v) ? v : undefined;
    case 'priceUnit':
      return has(ALL_PRICE_UNITS, v) ? v : undefined;
    case 'type':
      return isProductType(v) ? v : undefined;
    case 'colour':
      return isStoneColour(v) ? v : undefined;
    case 'minPrice':
    case 'maxPrice':
      return digits(v);
  }
};

/** Route params (`useLocalSearchParams`) or a parsed query string. */
export type ParamsLike = Record<string, string | string[] | null | undefined>;
const one = (params: ParamsLike, key: string): string | null => {
  const v = params[key];
  const first = Array.isArray(v) ? v[0] : v;
  return typeof first === 'string' ? first : null;
};

/** "q=x&city=Lahore" (with or without "?") → params. */
export const paramsFromQuery = (query: string): ParamsLike => {
  const out: Record<string, string> = {};
  for (const part of query.replace(/^\?/, '').split('&')) {
    if (!part) continue;
    const eq = part.indexOf('=');
    const decode = (s: string) => {
      try {
        return decodeURIComponent(s.replace(/\+/g, ' '));
      } catch {
        return s;
      }
    };
    const key = decode(eq < 0 ? part : part.slice(0, eq));
    if (!(key in out)) out[key] = eq < 0 ? '' : decode(part.slice(eq + 1));
  }
  return out;
};

/** `scopes` = the scopes offered right now (chrome rule); a scope that is not offered reads as stone. */
export const parseSearchParams = (params: ParamsLike, scopes: readonly Scope[]): SearchState => {
  const rawScope = one(params, 'scope');
  const alias = rawScope === 'import' ? 'blocks' : rawScope; // the section's first name
  const scope: Scope = alias && (scopes as readonly string[]).includes(alias) ? (alias as Scope) : 'stone';
  const cityRaw = one(params, 'city');
  const state: SearchState = { q: (one(params, 'q') ?? '').trim().slice(0, 120), scope };
  if (cityRaw !== null) state.city = cityRaw.trim() === '' || cityRaw.trim().toLowerCase() === 'all' ? 'all' : cityRaw.trim().slice(0, 60);
  if (one(params, 'strict') === '1') state.strict = true;
  const sortRaw = one(params, 'sort');
  if (sortRaw && sortRaw !== 'relevance' && (SORTS as readonly string[]).includes(sortRaw)) state.sort = sortRaw as Sort;
  for (const key of FILTER_KEYS) {
    const v = validFilter(key, one(params, key));
    if (v) state[key] = v;
  }
  const node = (one(params, 'node') ?? '').trim();
  if (/^[a-z0-9][a-z0-9-]{0,60}$/.test(node)) state.node = node;
  return state;
};

/** The link's parameters in the web's key order; defaults are omitted. */
export const searchRouteParams = (s: SearchState): [key: string, value: string][] => {
  const out: [string, string][] = [];
  if (s.q) out.push(['q', s.q]);
  if (s.city !== undefined) out.push(['city', s.city]);
  for (const key of FILTER_KEYS) if (s[key]) out.push([key, s[key]!]);
  if (s.node) out.push(['node', s.node]);
  if (s.sort && s.sort !== 'relevance') out.push(['sort', s.sort]);
  if (s.scope !== 'stone') out.push(['scope', s.scope]);
  if (s.strict) out.push(['strict', '1']);
  return out;
};

const enc = (v: string): string => encodeURIComponent(v).replace(/%20/g, '+');
/** Same string the web writes after "/search?" (URLSearchParams encoding). */
export const serializeSearch = (s: SearchState): string =>
  searchRouteParams(s)
    .map(([k, v]) => `${k}=${enc(v)}`)
    .join('&');

/* ───────────────────────── City ───────────────────────── */

/** The city the search runs in ('' = everywhere): the link's city, else the remembered one. */
export const effectiveCity = (s: Pick<SearchState, 'city'>, memory: string | null | undefined): string =>
  s.city === undefined ? (memory ?? '') : s.city === 'all' ? '' : s.city;

/** What the memory should become after a link was opened: a named city is remembered; 'all' and "no city" leave it alone. */
export const memoryAfterLink = (s: Pick<SearchState, 'city'>, memory: string | null): string | null => (s.city && s.city !== 'all' ? s.city : memory);

/** The buyer picked a city (or "All cities" = null) in the search screen: the memory takes it and the state inherits. */
export const pickCity = (s: SearchState, city: string | null): { state: SearchState; memory: string | null } => {
  return { state: omit(s, 'city', 'strict'), memory: city && city.trim() ? city.trim() : null };
};

/** The memory changed somewhere else (Home's city pill): the search follows it. */
export const followMemory = (s: SearchState, memory: string | null): SearchState => {
  if (s.city === undefined || s.city === memory) return s;
  return omit(s, 'city', 'strict');
};

/* ───────────────────────── API queries ───────────────────────── */

export interface StoneQuery {
  q?: string;
  city?: string;
  node?: string;
  category?: string;
  application?: string;
  form?: string;
  finish?: string;
  minPrice?: string;
  maxPrice?: string;
  priceUnit?: string;
  type?: string;
  colour?: string;
  sort?: Sort;
  fallback?: boolean;
}

/** `GET /api/listings/search` parameters for a state (`ListingFilters`). */
export const stoneQuery = (s: SearchState, memory: string | null | undefined): StoneQuery => {
  const query: StoneQuery = {};
  if (s.q) query.q = s.q;
  const city = effectiveCity(s, memory);
  if (city) query.city = city;
  for (const key of FILTER_KEYS) if (s[key]) query[key] = s[key];
  if (s.node) query.node = s.node;
  if (s.sort && s.sort !== 'relevance') query.sort = s.sort;
  return query;
};

/** The same search across all cities — marked `fallback` for the API's analytics only. */
export const fallbackQuery = (query: StoneQuery): StoneQuery => {
  return { ...omit(query, 'city'), fallback: true };
};

/** Zero results in a city → run the search everywhere, unless the buyer asked for "<city> only". */
export const wantsFallback = (input: { scope: Scope; city: string; strict?: boolean; loaded: boolean; total: number }): boolean =>
  input.scope === 'stone' && !!input.city && !input.strict && input.loaded && input.total === 0;

/** A thin result in a city gets a quiet way out — never an automatic widening. */
export const showMoreElsewhere = (input: { city: string; total: number; hasMore: boolean }): boolean => !!input.city && input.total >= 1 && input.total <= 2 && !input.hasMore;

/** Feed parameters of a section scope, as the web sends them (blocks have no city). */
export const verticalQuery = (scope: Exclude<Scope, 'stone'>, s: Pick<SearchState, 'q'>, city: string): { q?: string; city?: string } => ({
  q: s.q || undefined,
  city: scope === 'blocks' ? undefined : city || undefined,
});

/* ───────────────────────── Filters ───────────────────────── */

export const hasFilters = (s: SearchState): boolean => FILTER_KEYS.some((k) => !!s[k]) || !!s.node;

/** Every filter off; keyword, scope, sort and the city stay. */
export const clearFilters = (s: SearchState): SearchState => {
  const next: SearchState = { q: s.q, scope: s.scope };
  if (s.city !== undefined) next.city = s.city;
  if (s.sort) next.sort = s.sort;
  if (s.strict) next.strict = true;
  return next;
};

/** The "Form" control holds a form OR a newer product type. */
export const formOrType = (s: Pick<SearchState, 'form' | 'type'>): string => s.type ?? s.form ?? '';
/** A form writes `form`; a newer type writes `type` and drops the finish (those products have their own finishes), as on the web. */
export const withFormOrType = (s: SearchState, value: string): SearchState => {
  const rest: SearchState = omit(s, 'form', 'type');
  if (!value) return rest;
  if (has(STONE_FORMS, value)) return { ...rest, form: value };
  if (!isProductType(value)) return rest;
  return { ...omit(rest, 'finish'), type: value };
};

/** Options of the Form control: the four forms, then the live newer types (+ the selected one, so it never vanishes). */
export const formOptions = (liveTypes: readonly string[] | null | undefined, selectedType?: string): { value: string; label: string }[] => {
  const extra = [...new Set([...(liveTypes ?? []), ...(selectedType ? [selectedType] : [])])].filter((t) => isProductType(t) && !has(STONE_FORMS, t));
  return [...STONE_FORMS.map((f) => ({ value: f as string, label: titleCase(f) })), ...extra.map((t) => ({ value: t, label: isProductType(t) ? PRODUCT_TYPE_LABELS[t] : t }))];
};

/** Set / clear one filter; a change of the search always leaves "<city> only". */
export const withFilter = (s: SearchState, key: FilterKey, value: string | null | undefined): SearchState => {
  const next: SearchState = { ...s };
  const v = validFilter(key, value);
  if (v) next[key] = v;
  else delete next[key];
  delete next.strict;
  return next;
};

export const titleCase = (value: string): string =>
  value
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

/* ───────────────────────── Chips + heading ───────────────────────── */

export type ChipKey = 'city' | 'category' | 'application' | 'form' | 'type' | 'colour' | 'finish' | 'price' | 'node';
export interface ActiveChip {
  key: ChipKey;
  label: string;
}

/** Every visible constraint, city included. The Filters badge counts exactly these. */
export const activeChips = (s: SearchState, opts: { city: string; withCity: boolean; nodeLabel?: string | null }): ActiveChip[] => {
  const chips: ActiveChip[] = [];
  if (opts.withCity && opts.city) chips.push({ key: 'city', label: opts.city });
  if (s.node) chips.push({ key: 'node', label: opts.nodeLabel || titleCase(s.node.replace(/-/g, '_')) });
  if (s.category) chips.push({ key: 'category', label: titleCase(s.category) });
  if (s.application) chips.push({ key: 'application', label: (ALL_APPLICATION_LABELS as Record<string, string>)[s.application] ?? titleCase(s.application) });
  if (s.form) chips.push({ key: 'form', label: titleCase(s.form) });
  if (s.type) chips.push({ key: 'type', label: isProductType(s.type) ? PRODUCT_TYPE_LABELS[s.type] : titleCase(s.type) });
  if (s.colour) chips.push({ key: 'colour', label: isStoneColour(s.colour) ? STONE_COLOUR_LABELS[s.colour] : titleCase(s.colour) });
  if (s.finish) chips.push({ key: 'finish', label: titleCase(s.finish) });
  if (s.minPrice || s.maxPrice || s.priceUnit) {
    const range = s.minPrice && s.maxPrice ? `Rs ${s.minPrice}–${s.maxPrice}` : s.minPrice ? `Rs ${s.minPrice}+` : s.maxPrice ? `Up to Rs ${s.maxPrice}` : 'Any price';
    chips.push({ key: 'price', label: s.priceUnit ? `${range} ${(ALL_PRICE_UNIT_LABELS as Record<string, string>)[s.priceUnit] ?? s.priceUnit}` : range });
  }
  return chips;
};

/** Removing a chip. `clearMemory` = the city chip was removed: the remembered city goes too. */
export const removeChip = (s: SearchState, key: ChipKey): { state: SearchState; clearMemory: boolean } => {
  if (key === 'city') return { state: pickCity(s, null).state, clearMemory: true };
  const next: SearchState = { ...s };
  if (key === 'price') {
    delete next.minPrice;
    delete next.maxPrice;
    delete next.priceUnit;
  } else delete next[key];
  return { state: next, clearMemory: false };
};

/** "12 listings for “ziarat white” in Rawalpindi" — the search, in words. */
export const headingFor = ({ scope, q, city, total }: { scope: Scope; q: string; city: string; total: number }): string => {
  const noun = scope === 'machinery' ? 'machine' : scope === 'blocks' ? 'lot' : scope === 'supplies' ? 'item' : 'listing';
  const count = `${String(Math.round(total)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} ${noun}${total === 1 ? '' : 's'}`;
  return `${count}${q ? ` for “${q}”` : ''}${city ? ` in ${city}` : ''}`;
};

/** The filter sheet's button. */
export const showLabel = (total: number | null | undefined, loading: boolean): string =>
  loading || total === null || total === undefined ? 'Updating…' : `Show ${String(total).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} listing${total === 1 ? '' : 's'}`;

/* ───────────────────────── Screen glue ───────────────────────── */

/** The scopes offered right now: stone always, a section while it passes the chrome rule (`useVisibleVerticals`). */
export const scopesFor = (visible: Partial<Record<Scope, boolean>>): Scope[] => ALL_SCOPES.filter((scope) => scope === 'stone' || !!visible[scope]);

/** Every route parameter the search screen owns. */
export const SEARCH_PARAM_KEYS = ['q', 'city', ...FILTER_KEYS, 'node', 'sort', 'scope', 'strict'] as const;

/**
 * The whole state as a `setParams` patch: every owned key is present, the ones
 * at their default are `undefined` — so a filter that was removed also leaves
 * the route (`setParams` merges).
 */
export const searchParamsPatch = (s: SearchState): Record<(typeof SEARCH_PARAM_KEYS)[number], string | undefined> => {
  const set = new Map(searchRouteParams(s));
  return Object.fromEntries(SEARCH_PARAM_KEYS.map((key) => [key, set.get(key)])) as Record<(typeof SEARCH_PARAM_KEYS)[number], string | undefined>;
};

/**
 * A link named a city ("?city=Lahore"): the memory takes it and the state goes
 * back to inheriting, so there is one source for "the buyer's city" while the
 * screen is open. `null` = nothing to adopt ('all' and "no city" stay as they are).
 */
export const adoptLinkCity = (s: SearchState): { state: SearchState; memory: string } | null => (s.city && s.city !== 'all' ? { state: omit(s, 'city'), memory: s.city } : null);

/**
 * "Show N listings" in the filter sheet. `running` = the city the search ran in
 * when the sheet opened ('' = everywhere), `chosen` = the sheet's city (null =
 * all cities). An untouched city keeps the link's city mode and the memory
 * (`memory: undefined`); a changed one goes through `pickCity`.
 */
export const applyFilterDraft = (applied: SearchState, draft: SearchState, running: string, chosen: string | null): { state: SearchState; memory: string | null | undefined } => {
  const picked = (chosen ?? '').trim();
  if (picked !== running) return pickCity(draft, picked || null);
  const state: SearchState = omit(draft, 'city');
  if (applied.city !== undefined) state.city = applied.city;
  return { state, memory: undefined };
};

/** A new keyword (typed, suggested or recent): trimmed like a link's, and it always leaves "<city> only". */
export const withKeyword = (s: SearchState, term: string, everywhere = false): SearchState => {
  const next: SearchState = { ...omit(s, 'strict'), q: term.replace(/\s+/g, ' ').trim().slice(0, 120) };
  if (everywhere) next.city = 'all';
  return next;
};
