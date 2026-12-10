/* eslint-disable */
// @generated — synced from the web repo (pakages/reports/aggregate.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Reports (Chunk 8) — aggregation helpers, PURE. Bucketing by Pakistan
 * day / week (Monday) / month, rates, medians, funnels, period-over-period
 * change, the generic record filter + facet counts, sorting and paging.
 * Tested in reports.test.ts.
 */

import {
  DAY_MS,
  PK_OFFSET_MS,
  addDays,
  dayFromEpoch,
  epochDay,
  pkDate,
  type ReportFilters,
  type TimeGroup,
} from "./filters";

/* ---------------- numbers ---------------- */

/** Median of the finite numbers (mean of the middle two on an even count); null when empty. */
export const median = (values: readonly (number | null | undefined)[]): number | null => {
  const xs = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b);
  if (!xs.length) return null;
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
};

export const sum = (values: readonly (number | null | undefined)[]): number =>
  values.reduce<number>((acc, v) => acc + (typeof v === "number" && Number.isFinite(v) ? v : 0), 0);

/** n / d as a fraction, null when d is 0. */
export const rate = (n: number, d: number): number | null => (d > 0 ? n / d : null);

/** n per 100 of d (e.g. inquiries per 100 views), one decimal; null when d is 0. */
export const per100 = (n: number, d: number): number | null => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);

/**
 * Change from the previous period as a fraction (0.25 = +25 %). null when
 * there is no previous figure or it was 0 while now is not (no meaningful %).
 */
export const pctChange = (current: number | null | undefined, previous: number | null | undefined): number | null => {
  if (current == null || previous == null) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / Math.abs(previous);
};

export type Totals = Record<string, number | null>;

/** `{ value, previous, change }` per key — the KPI tiles. */
export const compareTotals = (current: Totals, previous: Totals | null): Record<string, { value: number | null; previous: number | null; change: number | null }> => {
  const out: Record<string, { value: number | null; previous: number | null; change: number | null }> = {};
  for (const [k, v] of Object.entries(current)) {
    const p = previous ? previous[k] ?? null : null;
    out[k] = { value: v, previous: p, change: previous ? pctChange(v, p) : null };
  }
  return out;
};

/* ---------------- time buckets ---------------- */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Monday of the week of a Pakistan day (1970-01-01 was a Thursday). */
export const weekStart = (day: string): string => {
  const n = epochDay(day);
  return dayFromEpoch(n - ((n + 3) % 7));
};

/** Bucket key of a Pakistan day: day = YYYY-MM-DD, week = its Monday, month = YYYY-MM. */
export const bucketOfDay = (day: string, unit: TimeGroup): string =>
  unit === "day" ? day : unit === "week" ? weekStart(day) : day.slice(0, 7);

/** Bucket key of an instant (read in Pakistan time). */
export const bucketOf = (at: Date | number | string, unit: TimeGroup): string => bucketOfDay(pkDate(at), unit);

/** Every bucket key from `from` to `to` (inclusive days), in order. */
export const bucketKeys = (from: string, to: string, unit: TimeGroup): string[] => {
  const out: string[] = [];
  let last = "";
  for (let n = epochDay(from), end = epochDay(to); n <= end; n++) {
    const k = bucketOfDay(dayFromEpoch(n), unit);
    if (k !== last) {
      out.push(k);
      last = k;
    }
  }
  return out;
};

/** "10 Dec", "w/c 8 Dec", "Dec 2026". */
export const bucketLabel = (key: string, unit: TimeGroup): string => {
  if (unit === "month") {
    const [y, m] = key.split("-").map(Number);
    return `${MONTHS[m - 1]} ${y}`;
  }
  const [, m, d] = key.split("-").map(Number);
  return unit === "week" ? `w/c ${d} ${MONTHS[m - 1]}` : `${d} ${MONTHS[m - 1]}`;
};

export interface SeriesPoint {
  key: string;
  label: string;
  value: number;
  previous?: number | null;
}

/**
 * Time series over a range with zero-filled buckets. `items` carry a date
 * (instant) and an optional value (default 1 = count).
 */
export const timeSeries = <T>(
  items: readonly T[],
  dateOf: (t: T) => Date | number | string | null | undefined,
  unit: TimeGroup,
  from: string,
  to: string,
  valueOf: (t: T) => number = () => 1,
): SeriesPoint[] => {
  const keys = bucketKeys(from, to, unit);
  const acc = new Map<string, number>(keys.map((k) => [k, 0]));
  for (const it of items) {
    const d = dateOf(it);
    if (d === null || d === undefined) continue;
    const k = bucketOf(d, unit);
    if (acc.has(k)) acc.set(k, (acc.get(k) ?? 0) + valueOf(it));
  }
  return keys.map((k) => ({ key: k, label: bucketLabel(k, unit), value: acc.get(k) ?? 0 }));
};

/** Same, for rows already keyed by a Pakistan day (e.g. daily view buckets). */
export const daySeries = <T>(rows: readonly T[], dayOf: (t: T) => string, unit: TimeGroup, from: string, to: string, valueOf: (t: T) => number): SeriesPoint[] =>
  timeSeries(rows, (r) => Date.parse(`${dayOf(r)}T12:00:00.000Z`) - PK_OFFSET_MS, unit, from, to, valueOf);

/** Lines up the previous period's series with the current one, bucket by bucket (same position). */
export const withPrevious = (current: SeriesPoint[], previous: SeriesPoint[] | null): SeriesPoint[] =>
  current.map((p, i) => ({ ...p, previous: previous ? previous[i]?.value ?? 0 : null }));

/** UTC-midnight day bucket (ListingViewDay.day) → the calendar date it stands for. */
export const utcDayKey = (d: Date | string | number): string => new Date(Math.floor(new Date(d).getTime() / DAY_MS) * DAY_MS).toISOString().slice(0, 10);

/** Shift a YYYY-MM-DD range back by its own length (helper for tests / callers). */
export const previousRange = (from: string, to: string) => {
  const days = epochDay(to) - epochDay(from) + 1;
  return { from: addDays(from, -days), to: addDays(from, -1) };
};

/* ---------------- groups ---------------- */

export interface GroupRow {
  key: string;
  label: string;
  value: number;
  previous?: number | null;
  change?: number | null;
}

/** Sum of `valueOf` per key, biggest first (ties by label). Null / empty keys fall under `emptyKey`. */
export const groupTotals = <T>(
  items: readonly T[],
  keyOf: (t: T) => string | null | undefined | readonly string[],
  valueOf: (t: T) => number = () => 1,
  labelOf: (key: string) => string = (k) => k,
  emptyKey = "(none)",
): GroupRow[] => {
  const acc = new Map<string, number>();
  for (const it of items) {
    const raw = keyOf(it);
    const keys = Array.isArray(raw) ? (raw.length ? raw : [emptyKey]) : [raw || emptyKey];
    for (const k of keys as string[]) acc.set(k, (acc.get(k) ?? 0) + valueOf(it));
  }
  return [...acc.entries()]
    .map(([key, value]) => ({ key, label: key === emptyKey ? emptyKey : labelOf(key), value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
};

/** Adds previous-period figures + change to grouped rows (keys missing before = 0). */
export const groupsWithPrevious = (current: GroupRow[], previous: GroupRow[] | null): GroupRow[] => {
  if (!previous) return current.map((r) => ({ ...r, previous: null, change: null }));
  const prev = new Map(previous.map((r) => [r.key, r.value]));
  return current.map((r) => {
    const p = prev.get(r.key) ?? 0;
    return { ...r, previous: p, change: pctChange(r.value, p) };
  });
};

/* ---------------- funnels ---------------- */

export interface FunnelStep {
  key: string;
  label: string;
  count: number;
  /** Share of the first step. */
  ofStart: number | null;
  /** Share of the step before. */
  ofPrev: number | null;
}

export const funnel = (steps: readonly { key: string; label: string; count: number }[]): FunnelStep[] =>
  steps.map((s, i) => ({
    ...s,
    ofStart: rate(s.count, steps[0]?.count ?? 0),
    ofPrev: i === 0 ? null : rate(s.count, steps[i - 1].count),
  }));

/* ---------------- records: filters + facets ---------------- */

/**
 * The shape every report turns its rows into before filtering. Dimensions a
 * report does not have stay undefined (a filter on them is then not applied).
 */
export interface ReportRecord {
  /** One vertical, or several (a seller's lines). */
  vertical?: string | readonly string[] | null;
  /** Every catalogue node the item belongs to (ancestors included). */
  nodes?: readonly string[] | null;
  city?: string | null;
  country?: string | null;
  sellerId?: string | null;
  listingId?: string | null;
  status?: string | null;
  source?: string | null;
  channel?: string | null;
  provider?: string | null;
  event?: string | null;
  /** Lower-cased text the `q` filter searches. */
  text?: string | null;
}

export type FacetDim = "vertical" | "node" | "city" | "country" | "seller" | "listing" | "status" | "source" | "channel" | "provider" | "event";

const lc = (s: string) => s.toLowerCase();

const dimMatches = (r: ReportRecord, f: ReportFilters, dim: FacetDim): boolean => {
  switch (dim) {
    case "vertical": {
      if (!f.vertical.length) return true;
      const vs = Array.isArray(r.vertical) ? r.vertical : r.vertical ? [r.vertical as string] : [];
      return vs.some((v) => (f.vertical as readonly string[]).includes(v));
    }
    case "node":
      return !f.node || (!!r.nodes && r.nodes.includes(f.node));
    case "city":
      return !f.city.length || (!!r.city && f.city.some((c) => lc(c) === lc(r.city as string)));
    case "country":
      return !f.country.length || (!!r.country && f.country.includes(r.country.toUpperCase()));
    case "seller":
      return !f.seller || r.sellerId === f.seller;
    case "listing":
      return !f.listing || r.listingId === f.listing;
    case "status":
      return !f.status.length || (!!r.status && f.status.includes(r.status));
    case "source":
      return !f.source.length || (!!r.source && f.source.includes(r.source));
    case "channel":
      return !f.channel.length || (!!r.channel && f.channel.includes(r.channel));
    case "provider":
      return !f.provider.length || (!!r.provider && f.provider.includes(r.provider));
    case "event":
      return !f.event.length || (!!r.event && f.event.includes(r.event));
  }
};

const ALL_DIMS: readonly FacetDim[] = ["vertical", "node", "city", "country", "seller", "listing", "status", "source", "channel", "provider", "event"];

/** Does a record pass every filter (optionally ignoring one dimension — for its facet)? */
export const recordMatches = (r: ReportRecord, f: ReportFilters, except?: FacetDim): boolean => {
  for (const d of ALL_DIMS) if (d !== except && !dimMatches(r, f, d)) return false;
  if (f.q) {
    const needle = lc(f.q);
    if (!r.text || !r.text.includes(needle)) return false;
  }
  return true;
};

export const filterRecords = <T extends ReportRecord>(rows: readonly T[], f: ReportFilters): T[] => rows.filter((r) => recordMatches(r, f));

export interface FacetValue {
  value: string;
  label: string;
  count: number;
}

const facetKeys = (r: ReportRecord, dim: FacetDim): string[] => {
  switch (dim) {
    case "node":
      return r.nodes ? [...r.nodes] : [];
    case "vertical":
      return Array.isArray(r.vertical) ? [...r.vertical] : r.vertical ? [r.vertical as string] : [];
    case "seller":
      return r.sellerId ? [r.sellerId] : [];
    case "listing":
      return r.listingId ? [r.listingId] : [];
    default: {
      const v = r[dim];
      return v ? [String(v)] : [];
    }
  }
};

/**
 * Facet counts for the side panel: for each dimension, counts per value over
 * the records that pass every OTHER filter (so picking a city never hides the
 * other cities). Values sorted by count, capped at `limit`.
 */
export const facetCounts = (
  rows: readonly ReportRecord[],
  f: ReportFilters,
  dims: readonly FacetDim[],
  labelOf: (dim: FacetDim, value: string) => string = (_d, v) => v,
  limit = 200,
): Partial<Record<FacetDim, FacetValue[]>> => {
  const out: Partial<Record<FacetDim, FacetValue[]>> = {};
  for (const dim of dims) {
    const acc = new Map<string, number>();
    for (const r of rows) {
      if (!recordMatches(r, f, dim)) continue;
      for (const k of facetKeys(r, dim)) acc.set(k, (acc.get(k) ?? 0) + 1);
    }
    out[dim] = [...acc.entries()]
      .map(([value, count]) => ({ value, label: labelOf(dim, value), count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, limit);
  }
  return out;
};

/* ---------------- tables ---------------- */

const cmp = (a: unknown, b: unknown): number => {
  if (a instanceof Date) a = a.getTime();
  if (b instanceof Date) b = b.getTime();
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
};

/** Stable sort by one key; null / undefined / "" always last (both directions). */
export const sortRows = <T extends Record<string, unknown>>(rows: readonly T[], key: string, dir: "asc" | "desc" = "desc"): T[] =>
  rows
    .map((row, i) => ({ row, i }))
    .sort((x, y) => {
      const a = x.row[key];
      const b = y.row[key];
      const aNull = a === null || a === undefined || a === "";
      const bNull = b === null || b === undefined || b === "";
      if (aNull || bNull) return aNull === bNull ? x.i - y.i : aNull ? 1 : -1;
      const c = cmp(a, b);
      return (dir === "asc" ? c : -c) || x.i - y.i;
    })
    .map((x) => x.row);

export interface Page<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export const paginate = <T>(rows: readonly T[], page: number, pageSize = 50): Page<T> => {
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * pageSize, p * pageSize), total: rows.length, page: p, pageSize, pages };
};
