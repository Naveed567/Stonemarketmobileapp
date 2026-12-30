/**
 * Furniture & decor — every decision the screens make, pure (tested in
 * model.test.ts): what a `/furniture/<slug>` is, the filter ↔ query model, the
 * spec sheet, the inquiry payload and the thread's status / message maps.
 * Wording follows the buyer site (apps/user-ui … /furniture/**).
 */
import {
  FURNITURE_CATEGORIES,
  FURNITURE_CATEGORY_LABELS,
  FURNITURE_CATEGORY_SINGULAR,
  FURNITURE_FINISH_LABELS,
  FURNITURE_LIMITS,
  FURNITURE_ORIGIN_LABELS,
  furnitureAvailability,
  furnitureCategoryFromSlug,
  furnitureDims,
  furnitureIdFromParam,
  furniturePriceLabel,
  publicFurniturePath,
  type FurnitureCategory,
} from '@shared/furniture-schema';

import { guestBody, type GuestContact } from '@/features/buyer/kit/guest';
import type { ThreadMessage } from '@/features/buyer/kit/ThreadView';
import type { ListingMedia } from '@/features/listings/types';

import type { FurnitureInquiryMessage, FurnitureInquiryStatus, FurnitureMedia, FurnitureSitemap, PublicFurniture } from './types';

/* ───────────────────────── /furniture/<slug> ───────────────────────── */

export type FurnitureSlug = { kind: 'category'; category: FurnitureCategory; slug: string } | { kind: 'detail'; id: string } | { kind: 'unknown' };

/** One segment, two pages (as on the site): a category slug, or "<title>-<city>-<id>" / a bare id. */
export const parseFurnitureSlug = (param: string | string[] | null | undefined): FurnitureSlug => {
  const slug = String(Array.isArray(param) ? (param[0] ?? '') : (param ?? '')).trim().toLowerCase();
  const category = furnitureCategoryFromSlug(slug);
  if (category) return { kind: 'category', category, slug };
  const id = furnitureIdFromParam(slug);
  return id ? { kind: 'detail', id } : { kind: 'unknown' };
};

/** Last segment of a piece's page — "<title>-<city>-<id>", exactly the buyer site's (for `appRoutes.furniture(slug)` and the share link). */
export const pieceSlug = (piece: { id: string; title: string; city: string }): string => publicFurniturePath(piece).slice('/furniture/'.length);

/** The site's city slug for /furniture/<category>/<city> ("Dera Ghazi Khan" → "dera-ghazi-khan"). */
export const furnitureCitySlug = (city: string): string => city.trim().toLowerCase().replace(/\s+/g, '-');
export const cityFromSlug = (slug: string | null | undefined, cities: readonly string[]): string | null => {
  const wanted = String(slug ?? '').trim().toLowerCase();
  return cities.find((c) => furnitureCitySlug(c) === wanted) ?? null;
};

/** Cities that have at least one live piece of a category (the "… by city" links and the city page's guard). */
export const citiesOfCategory = (sitemap: Pick<FurnitureSitemap, 'combos'> | null | undefined, category: FurnitureCategory): string[] =>
  (sitemap?.combos ?? []).filter((c) => c.category === category && c.count > 0).map((c) => c.city);

/** Category chips of the landing: the ones with stock (most pieces first), else the first eight — as the site. */
export const categoryTiles = (sitemap: Pick<FurnitureSitemap, 'categories'> | null | undefined): { category: FurnitureCategory; label: string; count: number }[] => {
  const counts = new Map((sitemap?.categories ?? []).map((c) => [c.category, c.count]));
  const withStock = FURNITURE_CATEGORIES.filter((c) => (counts.get(c) ?? 0) > 0);
  const shown = withStock.length ? withStock : FURNITURE_CATEGORIES.slice(0, 8);
  return shown.map((category) => ({ category, label: FURNITURE_CATEGORY_LABELS[category], count: counts.get(category) ?? 0 }));
};

/* ───────────────────────── Filters ───────────────────────── */

/** The feed's filters — the same parameters as the site's /furniture?q=&city=&minPrice=&maxPrice=&madeToOrder=1. */
export interface FurnitureFilters {
  q: string;
  city: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  madeToOrder: boolean;
}

export const EMPTY_FURNITURE_FILTERS: FurnitureFilters = { q: '', city: null, minPrice: null, maxPrice: null, madeToOrder: false };

type RouteParams = Record<string, string | string[] | undefined>;
const one = (params: RouteParams, key: string): string => {
  const v = params[key];
  return (Array.isArray(v) ? v[0] : v) ?? '';
};
/** "45,000" / "45000 Rs" → 45000; anything that is not a positive whole number → null. */
export const priceFromText = (raw: string | number | null | undefined): number | null => {
  const n = parseInt(String(raw ?? '').replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Route params → the initial filters (a deep link such as /furniture?city=Lahore&madeToOrder=1). */
export const filtersFromParams = (params: RouteParams): FurnitureFilters => {
  const city = one(params, 'city').trim();
  return {
    q: one(params, 'q').trim().slice(0, 60),
    city: city && city !== 'all' ? city.slice(0, 60) : null,
    minPrice: priceFromText(one(params, 'minPrice')),
    maxPrice: priceFromText(one(params, 'maxPrice')),
    madeToOrder: one(params, 'madeToOrder') === '1',
  };
};

export interface FurnitureFeedQuery {
  category?: FurnitureCategory;
  city?: string;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  madeToOrder?: '1';
}

/** Filters (+ the page's fixed category / city) → the query of `GET /api/furniture/feed`. Empty values are left out. */
export const feedQueryOf = (filters: FurnitureFilters, fixed: { category?: FurnitureCategory | null; city?: string | null } = {}): FurnitureFeedQuery => {
  const query: FurnitureFeedQuery = {};
  if (fixed.category) query.category = fixed.category;
  const city = fixed.city ?? filters.city;
  if (city) query.city = city;
  const q = filters.q.trim().slice(0, 60);
  if (q) query.q = q;
  if (filters.minPrice) query.minPrice = filters.minPrice;
  if (filters.maxPrice) query.maxPrice = filters.maxPrice;
  if (filters.madeToOrder) query.madeToOrder = '1';
  return query;
};

export const hasFurnitureFilters = (filters: FurnitureFilters): boolean => !!(filters.q.trim() || filters.city || filters.minPrice || filters.maxPrice || filters.madeToOrder);

const rs = (amount: number): string => `Rs ${Math.round(amount).toLocaleString('en-US')}`;
/** Label of the price chip: "Price", "Rs 10,000 – 50,000", "From Rs 10,000", "Up to Rs 50,000". */
export const priceChipLabel = (filters: Pick<FurnitureFilters, 'minPrice' | 'maxPrice'>): string => {
  const { minPrice, maxPrice } = filters;
  if (minPrice && maxPrice) return `${rs(minPrice)} – ${Math.round(maxPrice).toLocaleString('en-US')}`;
  if (minPrice) return `From ${rs(minPrice)}`;
  if (maxPrice) return `Up to ${rs(maxPrice)}`;
  return 'Price';
};

/** A min above the max is a typing slip — swap them rather than show an empty feed. */
export const normalizePriceRange = (min: number | null, max: number | null): { minPrice: number | null; maxPrice: number | null } =>
  min && max && min > max ? { minPrice: max, maxPrice: min } : { minPrice: min, maxPrice: max };

/** "3 matching pieces" / "1 piece" — the count line above the grid. */
export const piecesCountText = (total: number, filtered: boolean): string => `${total} ${filtered ? 'matching ' : ''}piece${total === 1 ? '' : 's'}`;

/* ───────────────────────── Card and detail text ───────────────────────── */

type Priced = Pick<PublicFurniture, 'priceType' | 'priceAmount'>;
export const isPriceOnRequest = (piece: Priced): boolean => piece.priceType === 'on_request' || piece.priceAmount == null;
/** Price through the shared formatter only: "Rs 45,000 per piece" · "… (negotiable)" · "Price on inquiry". */
export const furniturePrice = (piece: Priced): string => furniturePriceLabel(piece);

/** "Green Hill · Imported" — the word Imported only; the model has no country. */
export const stoneLine = (piece: Pick<PublicFurniture, 'stoneUsed' | 'originType'>): string => `${piece.stoneUsed}${piece.originType === 'imported' ? ' · Imported' : ''}`;

type Stocked = Pick<PublicFurniture, 'quantity' | 'madeToOrder' | 'leadTimeDays' | 'isSample'>;
/** "3 in stock" · "Out of stock" · "Made to order · 21-day lead time" · "Showpiece · made to order" (shared rule). */
export const stockLine = (piece: Stocked): string => furnitureAvailability(piece);

const baseCity = (city: string): string => city.split('(')[0]!.trim();

/** The spec sheet, in the site's order. Empty values are dropped by `SpecTable`. */
export const furnitureSpecs = (piece: PublicFurniture): [label: string, value: string | null][] => [
  ['Type', FURNITURE_CATEGORY_SINGULAR[piece.category] ?? null],
  ['Stone', piece.stoneUsed],
  ['Dimensions', furnitureDims(piece)],
  ['Weight', piece.weightKg ? `${piece.weightKg} kg` : null],
  ['Finish', piece.finish ? (FURNITURE_FINISH_LABELS[piece.finish] ?? null) : null],
  ['Colour', piece.colour],
  ['Origin', FURNITURE_ORIGIN_LABELS[piece.originType] ?? null], // "Imported" only — never a country
  ['Availability', stockLine(piece)],
  ['Delivery', `Arranged by StoneMarket from ${baseCity(piece.city)} — cost confirmed with your inquiry`],
  ['Price', furniturePrice(piece)],
  ['Ref', piece.refNumber],
];

/** Furniture media rows → what `MediaCarousel` takes. */
export const toListingMedia = (media: readonly FurnitureMedia[] | null | undefined): ListingMedia[] =>
  (media ?? []).map((m) => ({
    id: m.id,
    type: m.type,
    url: m.url,
    fallbackUrl: m.fallbackUrl ?? null,
    thumbnailUrl: m.thumbnailUrl ?? null,
    durationSeconds: m.durationSeconds ?? null,
    isCover: !!m.isCover,
    autoGenerated: false,
  }));

export const hasVideo = (piece: Pick<PublicFurniture, 'media'>): boolean => !!piece.media?.some((m) => m.type === 'video');

/** Text of the share sheet: title, price and the canonical page on the buyer site. */
export const shareMessage = (piece: Pick<PublicFurniture, 'title' | 'priceType' | 'priceAmount'>, url: string): string => `${piece.title} — ${furniturePrice(piece)}\n${url}?utm_source=app_share`;

/** Prefilled WhatsApp text to the StoneMarket desk (never to a seller). */
export const whatsappText = (piece: Pick<PublicFurniture, 'title' | 'refNumber' | 'city'>, url: string): string =>
  `Assalam o alaikum, I am interested in this piece on StoneMarket: ${piece.title}${piece.refNumber ? ` (${piece.refNumber})` : ''}, ${piece.city}.\n${url}`;

/* ───────────────────────── Inquiry ───────────────────────── */

type Wanted = Pick<PublicFurniture, 'quantity' | 'madeToOrder'>;

/** Most pieces a buyer may ask for: stock, or the API's cap when the seller also makes to order. */
export const maxPieces = (piece: Wanted): number => (piece.madeToOrder ? FURNITURE_LIMITS.maxQuantity : Math.max(1, piece.quantity));
export const clampPieces = (wanted: number, piece: Wanted): number => Math.min(maxPieces(piece), Math.max(1, Math.floor(Number.isFinite(wanted) ? wanted : 1)));

/** Under the pieces stepper: "2 in stock" / "Made to order" (+ " · made to order for you" past the stock). */
export const piecesHint = (piece: Wanted, wanted: number): string =>
  `${piece.quantity > 0 ? `${piece.quantity} in stock` : 'Made to order'}${piece.madeToOrder && wanted > piece.quantity ? ' · made to order for you' : ''}`;

export const INQUIRY_MESSAGE_MAX = 2000;
export const inquiryPlaceholder = (title: string): string => `e.g. Is the ${title} available? I need it delivered to Lahore — what is the delivery time and cost?`;

export interface FurnitureInquiryForm {
  message: string;
  quantity: number;
}
export const inquiryProblems = (form: FurnitureInquiryForm): { message?: string } => {
  const message = form.message.trim();
  if (!message) return { message: 'Write a short message first' };
  if (message.length > INQUIRY_MESSAGE_MAX) return { message: 'That message is too long' };
  return {};
};

export interface FurnitureInquiryBody {
  listingId: string;
  message: string;
  quantity: number;
  madeToOrder: boolean;
  name?: string;
  phone?: string;
  city?: string;
}

/**
 * Body of `POST /api/furniture/inquiries`. `madeToOrder` is true only when the
 * buyer wants more than the stock AND the seller makes to order (the site's
 * rule). Guest fields only when signed out; the honeypot is never sent.
 */
export const inquiryPayload = (piece: Wanted & { id: string }, form: FurnitureInquiryForm, signedIn: boolean, guest: GuestContact): FurnitureInquiryBody => {
  const quantity = clampPieces(form.quantity, piece);
  return {
    listingId: piece.id,
    message: form.message.trim().slice(0, INQUIRY_MESSAGE_MAX),
    quantity,
    madeToOrder: piece.madeToOrder && quantity > piece.quantity,
    ...guestBody(signedIn, guest),
  };
};

/* ───────────────────────── Thread ───────────────────────── */

export type StatusTone = 'brand' | 'neutral' | 'success' | 'warning' | 'danger' | 'info';

/** Status chip of an inquiry — the site's labels (the buyer never reads "admin"). */
const INQUIRY_STATUS: Record<FurnitureInquiryStatus, { label: string; tone: StatusTone }> = {
  new: { label: 'New', tone: 'info' },
  admin_reviewing: { label: 'Being reviewed', tone: 'warning' },
  forwarded: { label: 'With seller', tone: 'brand' },
  converted_to_order: { label: 'Order created', tone: 'success' },
  closed: { label: 'Closed', tone: 'neutral' },
};
export const inquiryStatusMeta = (status: string | null | undefined): { label: string; tone: StatusTone } => INQUIRY_STATUS[status as FurnitureInquiryStatus] ?? INQUIRY_STATUS.new;

/** A closed thread takes no more messages (the API refuses them) — the composer is hidden. */
export const threadClosed = (status: string | null | undefined): boolean => status === 'closed';
export const becameOrder = (status: string | null | undefined): boolean => status === 'converted_to_order';
export const CLOSED_NOTE = 'This inquiry is closed — send a new one from the listing.';

/** API messages → bubbles. The other side is "StoneMarket" or "Seller" — never a name. */
export const toThreadMessages = (messages: readonly FurnitureInquiryMessage[] | null | undefined): ThreadMessage[] =>
  (messages ?? []).map((m) => ({
    id: m.id,
    body: m.body,
    mine: m.sender === 'buyer',
    author: m.sender === 'buyer' ? undefined : m.sender === 'admin' ? 'StoneMarket' : 'Seller',
    createdAt: m.createdAt,
  }));
