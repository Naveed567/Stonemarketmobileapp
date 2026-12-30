/**
 * Cost calculator (/calculator) — the arithmetic and wording of the buyer
 * site's calculator-client.tsx as pure functions: quick estimate (rooms or
 * plot), measurement sheet (sections → per-stone summary), rate freshness and
 * the WhatsApp messages. The line parser itself is the site's
 * (`@shared/user-ui-utils/measure`). Nothing here reads the clock — callers
 * pass `now`. Tested in calculator.test.ts.
 */
import {
  COVERED_FACTOR,
  KANAL_MARLA,
  MARLA_SQFT,
  RATE_STALE_DAYS,
  RATE_UNCONFIRMED_DAYS,
  parseSheet,
  sheetSqft,
  type SheetUnit,
} from '@shared/user-ui-utils/measure';

import { groupDigits } from './prices';

/** A row of `GET /api/listings/calculator` (up to 500 live listings, priced first; no media). */
export interface CalcListing {
  id: string;
  refNumber: string | null;
  stoneName: string;
  stoneCategory: string;
  city: string;
  priceAmount: number | null;
  priceUnit: string | null;
  priceType: string;
  updatedAt: string;
}

export interface RoomRow {
  l: string;
  w: string;
}

export interface QuickState {
  mode: 'rooms' | 'plot';
  rooms: RoomRow[];
  plotValue: string;
  plotUnit: 'marla' | 'kanal';
  floors: string;
  wastage: string;
  /** null = not chosen yet (a `?stone=` link may preselect one). */
  stoneId: string | null;
}

export interface SheetGroup {
  id: string;
  name: string;
  customName: string;
  /** null = not chosen yet. */
  stoneId: string | null;
  /** null = the selected listing's own rate; a string = typed by the buyer ("custom rate"). */
  rate: string | null;
  text: string;
  unit: SheetUnit;
}

/** Section names of the measurement sheet, in the site's order. */
export const GROUP_NAMES = ['Flooring', 'Stairs', 'Kitchen', 'Window sill', 'Main door', 'Chaukhat', 'Roof band', 'Front', 'Skirting', 'Vanity', 'Wall cladding', 'Other'] as const;

export const emptyQuick = (): QuickState => ({ mode: 'rooms', rooms: [{ l: '', w: '' }], plotValue: '5', plotUnit: 'marla', floors: '1', wastage: '10', stoneId: null });

export const newGroup = (id: string): SheetGroup => ({ id, name: 'Flooring', customName: '', stoneId: null, rate: null, text: '', unit: 'in' });

/** The calculator's own FAQ (approved copy of the site's calculator page). */
export const CALCULATOR_FAQ: readonly { q: string; a: string }[] = [
  {
    q: 'How do I use the measurement sheet?',
    a: 'Type one measurement per line — length x width, e.g. "36 x 9". Each section has an inch/feet switch: keep inches for a mistri ki parchi, pick feet for room sizes ("12 x 10"). Add a quantity as a third number ("36 x 9 x 2") or after an equals sign ("36 x 9 = 2"). Urdu digits (٣٦ x ٩) work too. The calculator converts each line to square feet and totals everything by stone at your selected seller rates.',
  },
  {
    q: 'How many square feet in a marla?',
    a: 'This calculator uses the common convention of 1 marla = 225 sq ft (25 sq yd) and 1 kanal = 20 marla. For plot mode it assumes covered area is roughly 78% of the plot per floor. Some regions use 272 sq ft per marla — always confirm with your contractor’s actual measurements.',
  },
  {
    q: 'How much wastage should I add?',
    a: '10% is the standard allowance for cutting waste and breakage in flooring work — the calculator defaults to that. Complex layouts, stairs and heavy pattern-matching can push it to 15%.',
  },
  {
    q: 'Is this a final quotation?',
    a: 'No — it is a supply-only estimate at the listed seller rates, which can change with stock. Cutting, transport and fixing are not included. Send us your sheet on WhatsApp and the StoneMarket team will confirm final rates and availability, usually the same day.',
  },
];

/** "sintered_stone" → "Sintered stone". */
export const humanize = (s: string): string => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** "Rs 148,500" (whole rupees). */
export const rupees = (n: number): string => `Rs ${groupDigits(n)}`;

/** Typed number → a positive float, else 0. Accepts a decimal comma. */
const num = (text: string | null | undefined): number => {
  const n = parseFloat(String(text ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Per-sq-ft rate of a listing, or null (on request / another unit). */
export const listingRate = (l: CalcListing | null | undefined): number | null =>
  l && l.priceType !== 'on_request' && l.priceAmount != null && l.priceUnit === 'per_sqft' ? l.priceAmount : null;

/** The picker line under a stone's name: "Rs 450/sq ft · Lahore" · "Price on request · Lahore". */
export const stoneOptionNote = (l: CalcListing): string => {
  const rate = listingRate(l);
  return `${rate != null ? `Rs ${groupDigits(rate)}/sq ft` : 'Price on request'} · ${l.city}`;
};

/** Listings grouped by stone category, in the order the API sent them (priced first). */
export const stonesByCategory = (listings: readonly CalcListing[]): { category: string; label: string; listings: CalcListing[] }[] => {
  const map = new Map<string, CalcListing[]>();
  for (const l of listings) map.set(l.stoneCategory, [...(map.get(l.stoneCategory) ?? []), l]);
  return [...map.entries()].map(([category, rows]) => ({ category, label: humanize(category), listings: rows }));
};

/** `?stone=<refNumber>` → the listing to preselect. */
export const preselected = (listings: readonly CalcListing[], ref: string | null | undefined): CalcListing | null => (ref ? (listings.find((l) => l.refNumber === ref) ?? null) : null);

/* ───────────── freshness ───────────── */

export const daysSince = (iso: string, now: number): number => Math.max(0, Math.floor((now - new Date(iso).getTime()) / 86_400_000));

export interface Freshness {
  tone: 'fresh' | 'stale' | 'unconfirmed';
  label: string;
}

/** "updated today" · "rate may have changed · updated 20 days ago" · "rate to be confirmed (updated 45 days ago)". */
export const freshness = (listing: Pick<CalcListing, 'updatedAt'> | null | undefined, now: number): Freshness | null => {
  if (!listing) return null;
  const days = daysSince(listing.updatedAt, now);
  if (Number.isNaN(days)) return null;
  if (days > RATE_UNCONFIRMED_DAYS) return { tone: 'unconfirmed', label: `rate to be confirmed (updated ${days} days ago)` };
  if (days > RATE_STALE_DAYS) return { tone: 'stale', label: `rate may have changed · updated ${days} days ago` };
  return { tone: 'fresh', label: `updated ${days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'} ago`}` };
};

/* ───────────── quick estimate ───────────── */

export interface QuickResult {
  baseSqft: number;
  wastagePct: number;
  totalSqft: number;
  /** null without a per-sq-ft rate. */
  cost: number | null;
}

export const quickResult = (state: QuickState, stone: CalcListing | null | undefined): QuickResult => {
  const baseSqft =
    state.mode === 'rooms'
      ? state.rooms.reduce((sum, r) => (num(r.l) > 0 && num(r.w) > 0 ? sum + num(r.l) * num(r.w) : sum), 0)
      : num(state.plotValue) * (state.plotUnit === 'kanal' ? KANAL_MARLA : 1) * MARLA_SQFT * (num(state.floors) || 1) * COVERED_FACTOR;
  const wastagePct = num(state.wastage);
  const totalSqft = baseSqft * (1 + wastagePct / 100);
  const rate = listingRate(stone);
  return { baseSqft, wastagePct, totalSqft, cost: rate != null ? totalSqft * rate : null };
};

/** The plot-mode assumption line. */
export const PLOT_NOTE = `Assumes 1 marla = ${MARLA_SQFT} sq ft and covered area ≈ ${Math.round(COVERED_FACTOR * 100)}% of plot per floor. Confirm with your contractor's measurements.`;

/** WhatsApp text of "Ask about this" (the site's wording). */
export const quickAskText = (totalSqft: number, stone: Pick<CalcListing, 'stoneName' | 'refNumber'>): string =>
  `Salam! Mujhe takreeban ${totalSqft.toFixed(0)} sq ft ${stone.stoneName}${stone.refNumber ? ` (${stone.refNumber})` : ''} chahiye. Rate aur availability confirm kar dein.`;

/* ───────────── measurement sheet ───────────── */

export const groupLabel = (g: Pick<SheetGroup, 'name' | 'customName'>): string => (g.name === 'Other' ? g.customName.trim() || 'Other' : g.name);

/** The rate a section is costed at: the typed one, else the listing's. */
export const groupRate = (g: Pick<SheetGroup, 'rate'>, listing: CalcListing | null | undefined): number | null => {
  if (g.rate !== null) return num(g.rate) > 0 ? num(g.rate) : null;
  return listingRate(listing);
};

/** What the rate box shows. */
export const groupRateText = (g: Pick<SheetGroup, 'rate'>, listing: CalcListing | null | undefined): string => {
  if (g.rate !== null) return g.rate;
  const rate = listingRate(listing);
  return rate != null ? String(rate) : '';
};

/** True when the section's rupees are left out: the listing's own rate on a listing not updated for 30+ days. */
export const groupUnconfirmed = (g: Pick<SheetGroup, 'rate'>, listing: CalcListing | null | undefined, now: number): boolean =>
  g.rate === null && !!listing && daysSince(listing.updatedAt, now) > RATE_UNCONFIRMED_DAYS;

export interface StoneSummary {
  key: string;
  label: string;
  sqft: number;
  /** null = rate to be confirmed. */
  amount: number | null;
  rate: number | null;
  unconfirmed: boolean;
}

export interface SheetSummary {
  rows: StoneSummary[];
  grandSqft: number;
  grandPkr: number;
  hasUnconfirmed: boolean;
}

/** Sections with measurements, totalled per stone (sections without a stone group by their typed rate). */
export const sheetSummary = (groups: readonly SheetGroup[], listingOf: (g: SheetGroup) => CalcListing | null | undefined, now: number): SheetSummary => {
  const map = new Map<string, StoneSummary>();
  for (const g of groups) {
    const sqft = sheetSqft(parseSheet(g.text, g.unit));
    if (sqft <= 0) continue;
    const listing = listingOf(g) ?? null;
    const rate = groupRate(g, listing);
    const key = listing ? listing.id : `custom-${g.rate || 'none'}`;
    const entry = map.get(key) ?? { key, label: listing ? listing.stoneName : 'No stone selected', sqft: 0, amount: 0, rate, unconfirmed: false };
    entry.sqft += sqft;
    if (groupUnconfirmed(g, listing, now)) entry.unconfirmed = true;
    if (rate == null || entry.amount == null) entry.amount = null;
    else entry.amount += sqft * rate;
    map.set(key, entry);
  }
  const rows = [...map.values()];
  return {
    rows,
    grandSqft: rows.reduce((s, r) => s + r.sqft, 0),
    grandPkr: rows.reduce((s, r) => (r.amount != null && !r.unconfirmed ? s + r.amount : s), 0),
    hasUnconfirmed: rows.some((r) => r.unconfirmed || r.amount == null),
  };
};

export const rowIsPriced = (r: Pick<StoneSummary, 'amount' | 'unconfirmed'>): boolean => r.amount != null && !r.unconfirmed;

/** "EST-2026-4821" — `random` in [0, 1). */
export const estimateRef = (now: number, random: number): string => `EST-${new Date(now).getUTCFullYear()}-${Math.floor(1000 + Math.min(Math.max(random, 0), 0.9999) * 9000)}`;

/** The message "Send to StoneMarket" / "Share estimate" carries (the site's wording). */
export const sheetShareText = (summary: SheetSummary, ref: string): string =>
  [
    `Salam! StoneMarket calculator se estimate (${ref}):`,
    ...summary.rows.map((r) => `${r.label}: ${r.sqft.toFixed(1)} sq ft${rowIsPriced(r) ? ` @ Rs ${groupDigits(r.rate ?? 0)} = ${rupees(r.amount as number)}` : ' (rate confirm karni hai)'}`),
    `Total: ${summary.grandSqft.toFixed(1)} sq ft${summary.grandPkr > 0 ? ` — ${rupees(summary.grandPkr)}` : ''}`,
    'Rates confirm kar ke bata dein.',
  ].join('\n');

/** The hint beside a line the parser could not read (the site's Roman Urdu). */
export const badLineHint = (unit: SheetUnit): string => `samajh nahi aya — likhein: ${unit === 'in' ? '36 x 9 (inch)' : '12 x 10 (feet)'}`;

export const unitExample = (unit: SheetUnit): string => (unit === 'in' ? '36 x 9 = 2.25 sq ft' : '12 x 10 = 120 sq ft');
export const unitPlaceholder = (unit: SheetUnit): string => (unit === 'in' ? '36 x 9\n72 x 24 = 2\n٣٦ x ٩' : '12 x 10\n14 x 12 = 2\n١٢ x ١٠');
