/**
 * Block-lot form ↔ API body. Pure (no React / RN imports); tested in
 * model.test.ts. Fields, defaults and messages follow the seller web form
 * (`apps/seller-ui/src/app/(routes)/dashboard/blocks/new/page.tsx`); the
 * ranges are the API's (`blockBody`, `assertCurrency`, `assertComplete` in
 * `apps/api/src/modules/blocks/blocks.controller.ts`).
 *
 * Blocks only: stone name + type, quarry country, grade, L × W × H cm, weight
 * in tonnes, quantity, price per tonne or per m³, EXW quarry / FOB port.
 * No finish, no thickness, no per-sq-ft.
 */
import {
  BLOCK_GRADES,
  BLOCK_GRADE_LABELS,
  BLOCK_LIMITS,
  BLOCK_PRICE_BASES,
  BLOCK_PRICE_BASIS_LABELS,
  BLOCK_STONE_TYPES,
  BLOCK_STONE_TYPE_LABELS,
  BLOCK_TERMS_LABELS,
  BLOCK_TERMS_OPTIONS,
  blockCurrenciesFor,
  directionForCountry,
  formatBlockDims,
  formatBlockPrice,
  type BlockCurrency,
  type BlockDirection,
  type BlockGrade,
  type BlockPriceBasis,
  type BlockStoneType,
  type BlockTerms,
} from '@shared/blocks-schema';
import { blockExamples, blockFormRule, type BlockFormRule } from '@shared/blocks-schema/form-rules';
import { COUNTRIES, COUNTRY_CODES, flagEmoji } from '@shared/seller-schema';

import type { BlockRow, BlockStatus } from './types';

export interface BlockForm {
  title: string;
  stoneName: string;
  stoneType: BlockStoneType;
  /** ISO-2. */
  originCountry: string;
  quarry: string;
  grade: BlockGrade;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  avgWeightTonnes: string;
  blocksAvailable: string;
  /** '' = "Price on request". */
  priceAmount: string;
  priceBasis: BlockPriceBasis;
  currency: BlockCurrency;
  terms: BlockTerms;
  port: string;
  minOrderBlocks: string;
  leadTimeDays: string;
  description: string;
}

export type BlockErrors = Partial<Record<keyof BlockForm, string>>;

/** Limits the API enforces that are not in the shared schema (`blockBody`). */
export const BLOCK_RANGES = {
  stoneNameMax: 80,
  dimMinCm: 10,
  dimMaxCm: 2000,
  weightMaxTonnes: 100,
  countMax: 100_000,
  leadTimeMaxDays: 365,
} as const;

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === 'string' && (list as readonly string[]).includes(value);
const upper = (country: string | null | undefined): string => (country ?? 'PK').toUpperCase();
const isPk = (country: string | null | undefined): boolean => upper(country) === 'PK';

/* ---------------- Rules that follow the seller's country ---------------- */

/** Pakistan → a Pakistani lot (export); anywhere else → an imported lot. Set by the API, shown by the form. */
export const directionOf = (country: string | null | undefined): BlockDirection => directionForCountry(country);
/** Pakistani sellers may price in USD or PKR; everyone else quotes USD. */
export const currencyChoices = (country: string | null | undefined): readonly BlockCurrency[] => blockCurrenciesFor(country);

/**
 * Quarry-country choices. A supplier abroad gets the web form's list (every
 * country but Pakistan). A Pakistani seller ALSO gets Pakistan: their lots are
 * the "Pakistani blocks" of the buyer feed, which finds them by
 * `originCountry = PK` — the web form leaves Pakistan out for everyone, so a
 * Pakistani quarry cannot state its own country there (reported).
 */
export const originCountryOptions = (country: string | null | undefined): { value: string; label: string }[] =>
  COUNTRIES.filter((c) => c.code !== 'PK' || isPk(country)).map((c) => ({ value: c.code, label: `${flagEmoji(c.code)} ${c.name}` }));

/** The line under the form's title (the web form's wording). */
export const directionNote = (country: string | null | undefined): string =>
  `Blocks only — no slabs or tiles. ${
    directionOf(country) === 'export'
      ? 'Listed as a Pakistani lot (export): price in USD or PKR, ex-quarry or at the port.'
      : 'Listed as an imported lot: price in USD; StoneMarket quotes the buyer a landed PKR price.'
  } Country of origin is shown to buyers.`;

/** A new lot: the web form's defaults; the quarry country starts at the seller's own country. */
export const emptyForm = (profile?: { country?: string | null } | null): BlockForm => {
  const own = upper(profile?.country);
  return {
    title: '',
    stoneName: '',
    stoneType: 'marble',
    originCountry: COUNTRY_CODES.includes(own) ? own : 'TR',
    quarry: '',
    grade: 'commercial',
    lengthCm: '',
    widthCm: '',
    heightCm: '',
    avgWeightTonnes: '',
    blocksAvailable: '1',
    priceAmount: '',
    priceBasis: 'per_tonne',
    currency: 'USD',
    terms: 'fob',
    port: '',
    minOrderBlocks: '1',
    leadTimeDays: '',
    description: '',
  };
};

const text = (n: number | null | undefined): string => (typeof n === 'number' && Number.isFinite(n) ? String(n) : '');

export const formFromRow = (row: Partial<BlockRow>): BlockForm => ({
  title: row.title ?? '',
  stoneName: row.stoneName ?? '',
  stoneType: isOneOf(BLOCK_STONE_TYPES, row.stoneType) ? row.stoneType : 'marble',
  originCountry: (row.originCountry ?? 'TR').toUpperCase(),
  quarry: row.quarry ?? '',
  grade: isOneOf(BLOCK_GRADES, row.grade) ? row.grade : 'commercial',
  lengthCm: text(row.lengthCm),
  widthCm: text(row.widthCm),
  heightCm: text(row.heightCm),
  avgWeightTonnes: text(row.avgWeightTonnes),
  blocksAvailable: text(row.blocksAvailable) || '1',
  priceAmount: text(row.priceAmount),
  priceBasis: isOneOf(BLOCK_PRICE_BASES, row.priceBasis) ? row.priceBasis : 'per_tonne',
  currency: row.currency === 'PKR' ? 'PKR' : 'USD',
  terms: isOneOf(BLOCK_TERMS_OPTIONS, row.terms) ? row.terms : 'fob',
  port: row.port ?? '',
  minOrderBlocks: text(row.minOrderBlocks) || '1',
  leadTimeDays: text(row.leadTimeDays),
  description: row.description ?? '',
});

/**
 * What the terms and the price basis ask for (`blockFormRule`, shared with the
 * web form): FOB needs a loading port (EXW hides it), a price per m³ needs the
 * block size, a price per tonne needs the average weight.
 */
export const ruleOf = (form: Pick<BlockForm, 'terms' | 'priceBasis' | 'priceAmount'>): BlockFormRule => blockFormRule(form);
/** Placeholders that fit the quarry country (shared with the web form). */
export const examplesFor = (form: Pick<BlockForm, 'originCountry'>) => blockExamples(form.originCountry);

const clean = (value: string): string => value.replace(/[,\s]/g, '');
/** Whole number typed in a field: null when empty, NaN when it is not one. */
const wholeOf = (value: string): number | null => {
  const v = clean(value);
  if (!v) return null;
  return /^\d+$/.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : Number.NaN;
};
const decimalOf = (value: string): number | null => {
  const v = clean(value);
  if (!v) return null;
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : Number.NaN;
};
const bad = (n: number | null): n is number => n !== null && Number.isNaN(n);
const numOrNull = (n: number | null): number | null => (n === null || Number.isNaN(n) ? null : n);
/** Empty count fields mean 1, as on the web form. */
const countOf = (value: string): number => {
  const n = wholeOf(value);
  return n === null ? 1 : n;
};

export const stoneTypeOptions = BLOCK_STONE_TYPES.map((t) => ({ value: t, label: BLOCK_STONE_TYPE_LABELS[t] }));
export const gradeOptions = BLOCK_GRADES.map((g) => ({ value: g, label: BLOCK_GRADE_LABELS[g] }));
export const priceBasisOptions = BLOCK_PRICE_BASES.map((b) => ({ value: b, label: BLOCK_PRICE_BASIS_LABELS[b] }));
export const termsOptions = BLOCK_TERMS_OPTIONS.map((t) => ({ value: t, label: BLOCK_TERMS_LABELS[t] }));

/**
 * Field errors; empty object = ready to save. `country` is the seller's
 * country (the row's `sellerCountry` on an edit) — it decides the currencies.
 */
export const validate = (form: BlockForm, country: string | null | undefined): BlockErrors => {
  const e: BlockErrors = {};
  const R = BLOCK_RANGES;

  if (!form.title.trim()) e.title = 'Title is required.';
  else if (form.title.trim().length > BLOCK_LIMITS.titleMax) e.title = `Keep the title under ${BLOCK_LIMITS.titleMax} characters.`;
  if (!form.stoneName.trim()) e.stoneName = 'Stone name is required.';
  else if (form.stoneName.trim().length > R.stoneNameMax) e.stoneName = `Keep the stone name under ${R.stoneNameMax} characters.`;
  if (!isOneOf(BLOCK_STONE_TYPES, form.stoneType)) e.stoneType = 'Choose the stone type.';
  if (!COUNTRY_CODES.includes(form.originCountry.toUpperCase())) e.originCountry = 'Select a valid quarry country';
  if (form.quarry.trim().length > BLOCK_LIMITS.quarryMax) e.quarry = `Keep the quarry under ${BLOCK_LIMITS.quarryMax} characters.`;
  if (!isOneOf(BLOCK_GRADES, form.grade)) e.grade = 'Choose a grade.';

  // Block size: each side 10–2000 cm; all three or none (buyers see "L × W × H cm" only when all are there).
  const dims = [
    ['lengthCm', wholeOf(form.lengthCm)],
    ['widthCm', wholeOf(form.widthCm)],
    ['heightCm', wholeOf(form.heightCm)],
  ] as const;
  const rule = ruleOf(form);
  const given = dims.filter(([, n]) => n !== null).length;
  for (const [key, n] of dims) {
    if (n === null) {
      if (rule.dims === 'required') e[key] = 'Needed to price per m³.';
      else if (given > 0) e[key] = 'Enter all three: length, width and height.';
    } else if (bad(n) || n < R.dimMinCm || n > R.dimMaxCm) e[key] = `Whole cm, ${R.dimMinCm}–${R.dimMaxCm}.`;
  }

  const weight = decimalOf(form.avgWeightTonnes);
  if (weight === null) {
    if (rule.weight === 'required') e.avgWeightTonnes = 'Needed to price per tonne.';
  } else if (bad(weight) || weight <= 0 || weight > R.weightMaxTonnes) e.avgWeightTonnes = `Enter the weight in tonnes (up to ${R.weightMaxTonnes}).`;

  const available = wholeOf(form.blocksAvailable);
  if (available !== null && (bad(available) || available < 1 || available > R.countMax)) e.blocksAvailable = 'Enter how many blocks are available (at least 1).';
  const minOrder = wholeOf(form.minOrderBlocks);
  if (minOrder !== null && (bad(minOrder) || minOrder < 1 || minOrder > R.countMax)) e.minOrderBlocks = 'Enter the minimum order in blocks (at least 1).';
  if (!e.blocksAvailable && !e.minOrderBlocks && countOf(form.minOrderBlocks) > countOf(form.blocksAvailable)) e.minOrderBlocks = 'Minimum order cannot exceed the blocks available.';

  const lead = wholeOf(form.leadTimeDays);
  if (lead !== null && (bad(lead) || lead < 1 || lead > R.leadTimeMaxDays)) e.leadTimeDays = `Enter days, 1–${R.leadTimeMaxDays}.`;

  const price = wholeOf(form.priceAmount);
  if (price !== null && (bad(price) || price < 1)) e.priceAmount = 'Enter a whole amount, or leave it empty for “price on request”.';
  if (!isOneOf(BLOCK_PRICE_BASES, form.priceBasis)) e.priceBasis = 'Choose per tonne or per m³.';
  if (!currencyChoices(country).includes(form.currency)) e.currency = 'Suppliers outside Pakistan quote in USD';

  if (!isOneOf(BLOCK_TERMS_OPTIONS, form.terms)) e.terms = 'Choose the terms.';
  if (rule.port === 'required' && !form.port.trim()) e.port = 'FOB terms need a loading port.';
  else if (rule.port !== 'hidden' && form.port.trim().length > BLOCK_LIMITS.portMax) e.port = `Keep the port under ${BLOCK_LIMITS.portMax} characters.`;

  if (form.description.trim().length > BLOCK_LIMITS.descriptionMax) e.description = `Keep the description under ${BLOCK_LIMITS.descriptionMax} characters.`;
  return e;
};

export interface BlockPayload {
  title: string;
  stoneName: string;
  stoneType: BlockStoneType;
  originCountry: string;
  quarry: string | null;
  grade: BlockGrade;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  avgWeightTonnes: number | null;
  blocksAvailable: number;
  priceAmount: number | null;
  priceBasis: BlockPriceBasis;
  currency: BlockCurrency;
  terms: BlockTerms;
  /** Sent only while the terms ask for a port (FOB); left out for EXW so the row keeps its value — as the web form does. */
  port?: string | null;
  minOrderBlocks: number;
  leadTimeDays: number | null;
  description: string | null;
}

/** The body of `POST /api/blocks` and `PUT /api/blocks/:id` — the web form's `payload()`; null clears a field. Direction is never sent. */
export const payloadOf = (form: BlockForm): BlockPayload => ({
  title: form.title.trim(),
  stoneName: form.stoneName.trim(),
  stoneType: form.stoneType,
  originCountry: form.originCountry.toUpperCase(),
  quarry: form.quarry.trim() || null,
  grade: form.grade,
  lengthCm: numOrNull(wholeOf(form.lengthCm)),
  widthCm: numOrNull(wholeOf(form.widthCm)),
  heightCm: numOrNull(wholeOf(form.heightCm)),
  avgWeightTonnes: numOrNull(decimalOf(form.avgWeightTonnes)),
  blocksAvailable: numOrNull(wholeOf(form.blocksAvailable)) ?? 1,
  priceAmount: numOrNull(wholeOf(form.priceAmount)),
  priceBasis: form.priceBasis,
  currency: form.currency,
  terms: form.terms,
  ...(ruleOf(form).port !== 'hidden' ? { port: form.port.trim() || null } : {}),
  minOrderBlocks: numOrNull(wholeOf(form.minOrderBlocks)) ?? 1,
  leadTimeDays: numOrNull(wholeOf(form.leadTimeDays)),
  description: form.description.trim() || null,
});

/** "USD 320 / tonne · FOB Izmir" / "PKR 45,000 / tonne · EXW quarry" / "Price on request" — the shared formatter. */
export const priceText = (row: { priceAmount?: number | null; priceBasis?: string | null; terms?: string | null; port?: string | null; currency?: string | null }): string =>
  formatBlockPrice(row.priceAmount, row.priceBasis, row.terms, row.port, row.currency ?? 'USD');
export const formPriceText = (form: BlockForm): string => priceText(payloadOf(form));
/** "280 × 160 × 150 cm" once all three sides are in. */
export const formDimsText = (form: BlockForm): string | null => {
  const p = payloadOf(form);
  return formatBlockDims(p.lengthCm, p.widthCm, p.heightCm);
};

/* ---------------- Status behaviour (what the API does per status) ---------------- */

/** `PUT /api/blocks/:id` moves a live or rejected lot to `pending_review` (and clears the reason). */
export const saveSendsToReview = (status: BlockStatus | null | undefined): boolean => status === 'active' || status === 'rejected';
/** `POST /api/blocks/:id/submit` accepts only these. */
export const canSubmit = (status: BlockStatus | null | undefined): boolean => !status || status === 'draft' || status === 'rejected';

/** Tabs of "My block lots" — the web page's status chips. "Paused" = archived by StoneMarket (a seller cannot archive). */
export const BLOCK_TABS = [
  { key: 'all', label: 'All', status: null },
  { key: 'active', label: 'Live', status: 'active' },
  { key: 'pending_review', label: 'Pending', status: 'pending_review' },
  { key: 'draft', label: 'Drafts', status: 'draft' },
  { key: 'rejected', label: 'Rejected', status: 'rejected' },
  { key: 'archived', label: 'Paused', status: 'archived' },
] as const;
export type BlockTabKey = (typeof BLOCK_TABS)[number]['key'];

export const inTab = (status: string, tab: BlockTabKey): boolean => tab === 'all' || status === tab;
export const countByTab = (rows: readonly { status: string }[]): Record<BlockTabKey, number> => {
  const out: Record<BlockTabKey, number> = { all: rows.length, active: 0, pending_review: 0, draft: 0, rejected: 0, archived: 0 };
  for (const row of rows) if (row.status in out && row.status !== 'all') out[row.status as BlockTabKey] += 1;
  return out;
};

/** First failed-video reason on a lot (e.g. over the 5-minute limit) — shown on its row, like the web list. */
export const failedVideoReason = (row: Pick<BlockRow, 'media'>): string | null => {
  const failed = row.media?.find((m) => m.type === 'video' && m.processingStatus === 'failed');
  return failed ? failed.failureReason ?? 'Video failed to process — remove it and upload again.' : null;
};
