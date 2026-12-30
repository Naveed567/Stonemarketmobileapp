/**
 * Price and date text of the catalogue screens — the wording of the buyer
 * site's stone pages (utils/stones.ts `rangeLabel`, stone-schema
 * `stoneMetaTitle` / `stoneMetaDescription` / `formatRs`, rate-list/page.tsx).
 * Pure and Intl-free (Hermes builds differ); tested in prices.test.ts.
 */
export interface PriceRange {
  min: number;
  max: number;
}

/** Typical range (outliers dropped from 5 prices) with the true min / max beside it. */
export interface TypicalRange extends PriceRange {
  rawMin: number;
  rawMax: number;
  count: number;
}

/** 1500 → "1,500". */
export const groupDigits = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "Rs 1,350" · "—" when there is no price. */
export const rs = (n: number | null | undefined): string => (n == null ? '—' : `Rs ${groupDigits(n)}`);

/** "Rs 90–460" (no unit); a single value prints once; null without a range. */
export const formatRs = (r: PriceRange | null | undefined): string | null => (!r ? null : r.min === r.max ? `Rs ${groupDigits(r.min)}` : `Rs ${groupDigits(r.min)}–${groupDigits(r.max)}`);

/** "Rs 650–1,200/sq ft" · null when nothing is priced per sq ft. */
export const rangeLabel = (r: PriceRange | null | undefined): string | null => {
  const text = formatRs(r);
  return text ? `${text}/sq ft` : null;
};

/** Above this max ÷ min a range reads as noise in a headline — "From Rs min" instead (stone-schema TITLE_FROM_RATIO). */
export const FROM_RATIO = 4;

/**
 * The headline price of a stone hub / stone-in-city screen, exactly as the
 * site's titles print it: the TYPICAL range, or "From Rs min/sq ft" when the
 * range is wider than 4×. Null when nothing is priced per sq ft.
 */
export const typicalPriceLine = (typical: TypicalRange | null | undefined): string | null => {
  if (!typical) return null;
  return typical.max > FROM_RATIO * typical.min ? `From Rs ${groupDigits(typical.min)}/sq ft` : (rangeLabel(typical) as string);
};

/**
 * The line under the headline price (the site's meta description, split):
 * "Most slabs in this range · premium grades up to Rs 2,050" — "most slabs"
 * only when the range was trimmed from ≥ 5 prices, the premium clause only
 * when outliers were dropped.
 */
export const typicalPriceNote = (typical: TypicalRange | null | undefined): string | null => {
  if (!typical) return null;
  const parts: string[] = [];
  if (typical.count >= 5) parts.push('Most slabs are in this range');
  if (typical.max < typical.rawMax) parts.push(`premium grades up to Rs ${groupDigits(typical.rawMax)}`);
  if (!parts.length) return null;
  const text = parts.join(' · ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** "Islamabad" · "Islamabad & Rawalpindi" · "Islamabad, Rawalpindi & 3 more". */
export const cityList = (cities: readonly string[]): string =>
  cities.length <= 1 ? (cities[0] ?? '') : cities.length === 2 ? `${cities[0]} & ${cities[1]}` : `${cities[0]}, ${cities[1]} & ${cities.length - 2} more`;

/** "1 listing" · "21 listings". */
export const listingCount = (n: number): string => `${groupDigits(n)} listing${n === 1 ? '' : 's'}`;

/* ───────────── dates — Pakistan time (UTC+5, no daylight saving), no device-zone dependence ───────────── */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PK_OFFSET_MS = 5 * 60 * 60 * 1000;

const pkParts = (iso: string | null | undefined): { day: number; month: number; year: number } | null => {
  const t = iso ? new Date(iso).getTime() : NaN;
  if (Number.isNaN(t)) return null;
  const d = new Date(t + PK_OFFSET_MS);
  return { day: d.getUTCDate(), month: d.getUTCMonth(), year: d.getUTCFullYear() };
};

/** "2026-11-30T20:00:00Z" → "December 2026" (it is already 1 December in Pakistan). */
export const monthLabel = (iso: string | null | undefined): string | null => {
  const p = pkParts(iso);
  return p ? `${MONTHS[p.month]} ${p.year}` : null;
};

/** "2026-12-15T10:10:53Z" → "15 December 2026". */
export const dateLabel = (iso: string | null | undefined): string | null => {
  const p = pkParts(iso);
  return p ? `${p.day} ${MONTHS[p.month]} ${p.year}` : null;
};

/** Snapshot key "2026-11" → "November 2026". */
export const monthOfKey = (key: string | null | undefined): string | null => {
  const m = /^(\d{4})-(\d{2})$/.exec(String(key ?? ''));
  if (!m) return null;
  const month = Number(m[2]) - 1;
  return month >= 0 && month < 12 ? `${MONTHS[month]} ${m[1]}` : null;
};
