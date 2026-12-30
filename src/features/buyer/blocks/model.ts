/**
 * Blocks — the pure rules of the section: feed filters (route params ↔ state ↔
 * API query, the buyer site's `parseBlockFilters`), the texts of a lot (price
 * through the shared formatter only; the quarry country is ALWAYS shown) and
 * the "Request block quote" form → API body. Tested in model.test.ts.
 */
import {
  BLOCK_GRADES,
  BLOCK_GRADE_LABELS,
  BLOCK_ORIGIN_LABELS,
  BLOCK_PRICE_BASIS_LABELS,
  BLOCK_QUANTITY_UNIT_LABELS,
  BLOCK_STONE_TYPES,
  BLOCK_STONE_TYPE_LABELS,
  BLOCK_TERMS_LABELS,
  BLOCK_TERMS_OPTIONS,
  formatBlockDims,
  formatBlockPrice,
  type BlockGrade,
  type BlockOrigin,
  type BlockQuantityUnit,
  type BlockStoneType,
  type BlockTerms,
} from '@shared/blocks-schema';
import { countryName, flagEmoji } from '@shared/seller-schema';

import type { GuestContact, GuestProblems } from '@/features/buyer/kit/guest';
import { contactBody, contactProblems } from '@/features/buyer/machinery/common/contact';
import { oneParam, plural, positiveInt, type RouteParams } from '@/features/buyer/machinery/common/slug';

import type { BlockSitemap, PublicBlock } from './types';

/* ───────── filters ───────── */

export interface BlockFilters {
  q?: string;
  stoneType?: BlockStoneType;
  /** Two-level origin: Pakistan / Outside Pakistan … */
  origin?: BlockOrigin;
  /** … then the quarry country (ISO-2, never PK — that is origin=pk). */
  country?: string;
  /** City where the blocks sit. */
  city?: string;
  grade?: BlockGrade;
  terms?: BlockTerms;
}

/** The params the model reads — a change of any of them re-seeds the screen. */
export const BLOCK_FILTER_KEYS = ['q', 'stoneType', 'origin', 'country', 'city', 'grade', 'terms'] as const;

const within = <T extends string>(list: readonly T[], v: string): v is T => (list as readonly string[]).includes(v);

/** Route params → filters, as the site reads its URL. Unknown values are dropped. */
export const parseBlockFilters = (params: RouteParams): BlockFilters => {
  const f: BlockFilters = {};
  const q = oneParam(params, 'q').slice(0, 60);
  if (q) f.q = q;
  const stoneType = oneParam(params, 'stoneType');
  if (within(BLOCK_STONE_TYPES, stoneType)) f.stoneType = stoneType;
  const origin = oneParam(params, 'origin').toLowerCase();
  if (origin === 'pk' || origin === 'abroad') f.origin = origin;
  else if (/^[a-z]{2}$/.test(origin)) f.country = origin.toUpperCase(); // first-release links carried the country here
  const country = oneParam(params, 'country').toUpperCase();
  if (/^[A-Z]{2}$/.test(country) && country !== 'PK') f.country = country;
  if (f.country === 'PK') {
    delete f.country;
    f.origin = 'pk';
  }
  if (f.country) f.origin = 'abroad'; // the API lets a valid country win over `origin`
  const city = oneParam(params, 'city').slice(0, 60);
  if (city) f.city = city;
  const grade = oneParam(params, 'grade');
  if (within(BLOCK_GRADES, grade)) f.grade = grade;
  const terms = oneParam(params, 'terms');
  if (within(BLOCK_TERMS_OPTIONS, terms)) f.terms = terms;
  return f;
};

/** Filters → `GET /api/blocks/feed` query (page / limit added by the caller). */
export const blockFeedQuery = (f: BlockFilters): Record<string, string> => {
  const q: Record<string, string> = {};
  if (f.stoneType) q.stoneType = f.stoneType;
  if (f.origin) q.origin = f.origin;
  if (f.country && f.origin !== 'pk') q.country = f.country;
  if (f.city?.trim()) q.city = f.city.trim().slice(0, 60);
  if (f.grade) q.grade = f.grade;
  if (f.terms) q.terms = f.terms;
  if (f.q?.trim()) q.q = f.q.trim().slice(0, 60);
  return q;
};

/** How many filters the buyer chose (origin + its country count once). */
export const blockFilterCount = (f: BlockFilters): number => [f.q?.trim(), f.stoneType, f.origin || f.country, f.city, f.grade, f.terms].filter(Boolean).length;

export const hasBlockFilters = (f: BlockFilters): boolean => blockFilterCount(f) > 0;

export type BlockChipKey = 'stoneType' | 'origin' | 'city' | 'grade' | 'terms';

const countryLabel = (code: string): string => `${flagEmoji(code)} ${countryName(code)}`.trim();

/** Short labels of the active filters — shown above the feed, each removable. */
export const blockFilterChips = (f: BlockFilters): { key: BlockChipKey; label: string }[] => {
  const chips: { key: BlockChipKey; label: string }[] = [];
  if (f.country) chips.push({ key: 'origin', label: countryLabel(f.country) });
  else if (f.origin) chips.push({ key: 'origin', label: BLOCK_ORIGIN_LABELS[f.origin] });
  if (f.city) chips.push({ key: 'city', label: f.city });
  if (f.stoneType) chips.push({ key: 'stoneType', label: BLOCK_STONE_TYPE_LABELS[f.stoneType] });
  if (f.grade) chips.push({ key: 'grade', label: BLOCK_GRADE_LABELS[f.grade] });
  if (f.terms) chips.push({ key: 'terms', label: BLOCK_TERMS_LABELS[f.terms] });
  return chips;
};

/** Removes one chip's filter (the origin chip takes its country with it). */
export const withoutBlockFilter = (f: BlockFilters, key: BlockChipKey): BlockFilters => {
  const next = { ...f };
  delete next[key];
  if (key === 'origin') delete next.country;
  return next;
};

/** Countries abroad that have live lots — the second level of the origin filter. */
export const blockCountryOptions = (sitemap: Pick<BlockSitemap, 'origins'> | null | undefined): { value: string; label: string; count: number }[] =>
  (sitemap?.origins ?? [])
    .filter((o) => /^[A-Za-z]{2}$/.test(o.country ?? '') && o.country.toUpperCase() !== 'PK' && o.count > 0)
    .map((o) => ({ value: o.country.toUpperCase(), label: countryLabel(o.country.toUpperCase()), count: o.count }));

export const blockCityOptions = (sitemap: Pick<BlockSitemap, 'cities'> | null | undefined): { value: string; label: string; count: number }[] =>
  (sitemap?.cities ?? []).filter((c) => !!c.city?.trim() && c.count > 0).map((c) => ({ value: c.city, label: c.city, count: c.count }));

/* ───────── a lot's texts ───────── */

/** Last segment of a lot's page — the buyer site's own slug (`path`), else the bare id. */
export const blockSlug = (m: { id: string; path?: string | null }): string => {
  const path = String(m.path ?? '');
  const slug = path.startsWith('/blocks/') ? path.slice('/blocks/'.length).replace(/\/+$/, '') : '';
  return slug && slug.endsWith(m.id) ? slug : m.id;
};

/** "USD 320 / tonne · FOB Izmir" · "PKR 45,000 / tonne · EXW quarry" · "Price on request" — as quoted, never converted. */
export const blockPrice = (m: Pick<PublicBlock, 'priceAmount' | 'priceBasis' | 'terms' | 'port' | 'currency'>): string =>
  formatBlockPrice(m.priceAmount, m.priceBasis, m.terms, m.port, m.currency ?? 'USD');

export const blockPriceOnRequest = (m: Pick<PublicBlock, 'priceAmount'>): boolean => !m.priceAmount;

/** "🇹🇷 Turkey · Afyon" — the quarry country, always shown for blocks. */
export const blockOrigin = (m: Pick<PublicBlock, 'originCountry' | 'quarry'>): string => [countryLabel(m.originCountry), m.quarry?.trim() || null].filter(Boolean).join(' · ');

/** "12 blocks available · 30-day lead time". */
export const blockStockLine = (m: Pick<PublicBlock, 'blocksAvailable' | 'leadTimeDays'>): string =>
  [`${plural(m.blocksAvailable, 'block')} available`, m.leadTimeDays ? `${m.leadTimeDays}-day lead time` : null].filter(Boolean).join(' · ');

export const blockDirectionLabel = (m: Pick<PublicBlock, 'direction'>): string => (m.direction === 'export' ? 'Pakistani lot' : 'Imported lot');

/** "Grade A · Marble". */
export const blockKind = (m: Pick<PublicBlock, 'grade' | 'stoneType'>): string => [BLOCK_GRADE_LABELS[m.grade], BLOCK_STONE_TYPE_LABELS[m.stoneType]].filter(Boolean).join(' · ');

/** "Verified seller — Izmir, Turkey" (city; city + country for a seller abroad). Never a name. */
export const blockSellerLabel = (m: Pick<PublicBlock, 'seller' | 'location' | 'originCountry'>): string => {
  const country = (m.seller?.country || m.originCountry || 'PK').toUpperCase();
  const city = (m.seller?.city || m.location || '').split('(')[0]?.trim() ?? '';
  return `Verified seller — ${country !== 'PK' ? [city, countryName(country)].filter(Boolean).join(', ') : city || 'Pakistan'}`;
};

/** The spec sheet, in the site's order. Empty rows are skipped by `SpecTable`. */
export const blockSpecs = (m: PublicBlock): [string, string | number | null][] => [
  ['Origin', countryLabel(m.originCountry)],
  ['Location', m.location ?? null],
  ['Quarry', m.quarry ?? null],
  ['Stone', [m.stoneName, BLOCK_STONE_TYPE_LABELS[m.stoneType]].filter(Boolean).join(' · ')],
  ['Grade', BLOCK_GRADE_LABELS[m.grade] ?? null],
  ['Typical dimensions', formatBlockDims(m.lengthCm, m.widthCm, m.heightCm)],
  ['Avg weight', m.avgWeightTonnes ? `${m.avgWeightTonnes} tonnes / block` : null],
  ['Blocks available', m.blocksAvailable],
  ['Price basis', m.priceAmount ? `${m.currency} ${m.priceAmount.toLocaleString('en-US')} ${BLOCK_PRICE_BASIS_LABELS[m.priceBasis] ?? ''}`.trim() : 'On request'],
  ['Terms', BLOCK_TERMS_LABELS[m.terms] ?? null],
  ['Port', m.port ?? null],
  ['Min order', plural(Math.max(1, m.minOrderBlocks || 1), 'block')],
  ['Lead time', m.leadTimeDays ? `${m.leadTimeDays} days` : null],
  ['Ref', m.refNumber ?? null],
];

/** The small print under the specs — imported lots add the landed-price sentence. */
export const blockDealNote = (m: Pick<PublicBlock, 'direction'>): string =>
  `Blocks are sold as-seen by the seller. StoneMarket confirms availability and handles the deal${
    m.direction === 'import' ? ', quotes a landed PKR price on request, and arranges shipping and customs' : ''
  }; you never deal with the seller directly.`;

export const blockShareText = (m: Pick<PublicBlock, 'title' | 'priceAmount' | 'priceBasis' | 'terms' | 'port' | 'currency' | 'originCountry'>, url: string): string =>
  `${m.title} — ${blockPrice(m)} · ${countryName(m.originCountry)}\n${url}?utm_source=app_share`;

export const blockWhatsAppText = (m: Pick<PublicBlock, 'title' | 'refNumber'>): string =>
  `Assalam o alaikum, I am interested in this block lot on StoneMarket: ${m.title}${m.refNumber ? ` (${m.refNumber})` : ''}.`;

/** The line above the grid: "Latest block lots" · "3 matching lots". */
export const blockCountText = (total: number, filtered: boolean): string => (filtered ? `${total.toLocaleString('en-US')} matching lot${total === 1 ? '' : 's'}` : 'Latest block lots');

export const BLOCKS_HOW_IT_WORKS: readonly string[] = [
  'Watch the block-face video; check origin, grade, dimensions and the price basis (per tonne or per m³, EXW or FOB).',
  'Request a quote with the quantity you need and your target price — StoneMarket confirms availability with the quarry.',
  'Pakistani lots are quoted ex-quarry or at the port; imported lots can be quoted landed in PKR with shipping and customs arranged.',
];

/* ───────── "Request block quote" (RFQ) ─────────
 *   POST /api/blocks/item/:param/inquiry
 *   { name, phone, company?, destinationCity?, quantity, quantityUnit, targetPriceUsd?, landedQuote, message? }
 * `optionalAuth`: a guest may send it; name + phone are required either way.
 * The honeypot field `website` is never sent.
 */

export const BLOCK_MESSAGE_MAX = 1000;
export const BLOCK_COMPANY_MAX = 120;
export const BLOCK_CITY_MAX = 80;
const QUANTITY_MAX = 1_000_000;
const TARGET_MAX = 100_000_000;

/** What the form needs to know of the lot. */
export type QuoteLot = Pick<PublicBlock, 'minOrderBlocks' | 'blocksAvailable' | 'direction'>;

export interface BlockQuoteForm {
  contact: GuestContact;
  unit: BlockQuantityUnit;
  /** The stepper's value while the unit is `blocks`. */
  blocks: number;
  /** Typed quantity for tonnes / m³. */
  amount: string;
  /** Target price per unit, USD — optional. */
  target: string;
  company: string;
  destinationCity: string;
  /** "Quote me a landed price in PKR" — asked for imported lots only. */
  landed: boolean;
  message: string;
}

export const minBlocks = (lot: Pick<QuoteLot, 'minOrderBlocks'>): number => Math.max(1, Math.floor(lot.minOrderBlocks || 1));

export const emptyQuoteForm = (lot: QuoteLot, contact: GuestContact): BlockQuoteForm => ({
  contact: { name: contact.name, phone: contact.phone },
  unit: 'blocks',
  blocks: minBlocks(lot),
  amount: '',
  target: '',
  company: '',
  destinationCity: contact.city?.trim() ?? '',
  landed: lot.direction === 'import',
  message: '',
});

/** The stepper: never under the lot's minimum order, never over what is available. */
export const stepBlocks = (current: number, delta: number, lot: Pick<QuoteLot, 'minOrderBlocks' | 'blocksAvailable'>): number => {
  const min = minBlocks(lot);
  const max = Math.max(min, lot.blocksAvailable || 100_000);
  return Math.min(Math.max(min, Math.floor(current || min) + delta), max);
};

/** "per tonne or block" · "per tonne" · "per m³" — the unit the target price is read in. */
export const targetPriceUnit = (unit: BlockQuantityUnit): string => (unit === 'm3' ? 'm³' : unit === 'tonnes' ? 'tonne' : 'tonne or block');

export const quoteQuantity = (form: Pick<BlockQuoteForm, 'unit' | 'blocks' | 'amount'>): number | null =>
  form.unit === 'blocks' ? positiveInt(form.blocks, QUANTITY_MAX) : positiveInt(form.amount, QUANTITY_MAX);

export interface BlockQuoteProblems extends GuestProblems {
  quantity?: string;
  target?: string;
  message?: string;
}

export const blockQuoteProblems = (form: BlockQuoteForm, lot: QuoteLot): BlockQuoteProblems => {
  const problems: BlockQuoteProblems = contactProblems(form.contact);
  const quantity = quoteQuantity(form);
  const min = minBlocks(lot);
  if (!quantity) problems.quantity = `Enter the quantity in ${BLOCK_QUANTITY_UNIT_LABELS[form.unit]}.`;
  else if (form.unit === 'blocks' && quantity < min) problems.quantity = `Minimum order for this lot is ${min} block${min === 1 ? '' : 's'}`;
  if (form.target.trim() && !positiveInt(form.target, TARGET_MAX)) problems.target = 'Enter a whole number in USD, or leave it empty';
  if (form.message.trim().length > BLOCK_MESSAGE_MAX) problems.message = `Keep the message under ${BLOCK_MESSAGE_MAX} characters`;
  return problems;
};

export interface BlockQuoteBody {
  name: string;
  phone: string;
  company?: string;
  destinationCity?: string;
  quantity: number;
  quantityUnit: BlockQuantityUnit;
  targetPriceUsd?: number;
  landedQuote: boolean;
  message?: string;
}

export const blockQuoteBody = (form: BlockQuoteForm, lot: QuoteLot): BlockQuoteBody => {
  const { name, phone } = contactBody(form.contact);
  const company = form.company.trim().slice(0, BLOCK_COMPANY_MAX);
  const destinationCity = form.destinationCity.trim().slice(0, BLOCK_CITY_MAX);
  const target = positiveInt(form.target, TARGET_MAX);
  const message = form.message.trim();
  return {
    name,
    phone,
    ...(company ? { company } : {}),
    ...(destinationCity ? { destinationCity } : {}),
    quantity: quoteQuantity(form) ?? minBlocks(lot),
    quantityUnit: form.unit,
    ...(target ? { targetPriceUsd: target } : {}),
    // A landed PKR price only means something for a lot abroad.
    landedQuote: lot.direction === 'import' ? form.landed : false,
    ...(message ? { message } : {}),
  };
};

/* ───────── the buyer's own request (status-only lead) ───────── */

/** "🇹🇷 Turkey · USD 320 / tonne · FOB Izmir" under the lot's title on the request screen. */
export const leadListingLine = (listing: { originCountry?: string | null; priceLabel?: string | null }): string =>
  [listing.originCountry ? countryLabel(listing.originCountry) : null, listing.priceLabel?.trim() || null].filter(Boolean).join(' · ');

export const leadTargetText = (targetPriceUsd: number | null | undefined): string | null =>
  targetPriceUsd && targetPriceUsd > 0 ? `USD ${targetPriceUsd.toLocaleString('en-US')}` : null;
