/**
 * Supplies — every decision the screens make, pure (tested in model.test.ts):
 * what a `/supplies/<slug>` is, the filter ↔ query model, card and spec texts,
 * the inquiry payload and the thread's status / message maps. Wording follows
 * the buyer site (apps/user-ui … /supplies/**); prices come from the shared
 * formatter only and are never converted.
 */
import { countryName } from '@shared/seller-schema';
import {
  SUPPLY_CATEGORY_GROUP,
  SUPPLY_CATEGORY_LABELS,
  SUPPLY_CATEGORY_SINGULAR,
  SUPPLY_CATEGORY_SLUGS,
  SUPPLY_CONDITION_LABEL,
  SUPPLY_GROUPS,
  SUPPLY_GROUP_LABELS,
  SUPPLY_GROUP_SLUGS,
  SUPPLY_STOCK_LABELS,
  SUPPLY_STOCK_STATUSES,
  formatSupplyPrice,
  isSupplyCategory,
  isSupplyGroup,
  publicSupplyPath,
  supplyCategoriesIn,
  supplyCategoryFromSlug,
  supplyGroupFromSlug,
  supplyIdFromParam,
  supplyInquiryOpen,
  supplyMoqLabel,
  supplySlugTarget,
  supplyUnitWord,
  type SupplyCategory,
  type SupplyGroup,
  type SupplyStockStatus,
} from '@shared/supplies-schema';

import { guestBody, type GuestContact } from '@/features/buyer/kit/guest';
import type { ThreadMessage } from '@/features/buyer/kit/ThreadView';

import { leadStatusMeta, type LeadTone } from '../machinery/common/lead';
import { oneParam, type RouteParams } from '../machinery/common/slug';
import type { PublicSupply, SupplyInquiryMessage, SupplySitemap } from './types';

/* ───────────────────────── /supplies/<slug> ───────────────────────── */

/** A hub page: one group ("Tools & abrasives") or one category ("Blades & discs"). */
export type SupplyHub = { group: SupplyGroup } | { category: SupplyCategory };

export type SupplySlug = { kind: 'hub'; hub: SupplyHub; slug: string } | { kind: 'detail'; id: string } | { kind: 'unknown' };

/** One segment, three pages (as on the site): a group slug, a category slug, or "<title>-<city|country>-<id>" / a bare id. */
export const parseSupplySlug = (param: string | string[] | null | undefined): SupplySlug => {
  const slug = String(Array.isArray(param) ? (param[0] ?? '') : (param ?? '')).trim().toLowerCase();
  const hub = supplySlugTarget(slug);
  if (hub) return { kind: 'hub', hub, slug };
  const id = supplyIdFromParam(slug);
  return id ? { kind: 'detail', id } : { kind: 'unknown' };
};

export const hubLabel = (hub: SupplyHub): string => ('group' in hub ? SUPPLY_GROUP_LABELS[hub.group] : SUPPLY_CATEGORY_LABELS[hub.category]);
export const hubSlug = (hub: SupplyHub): string => ('group' in hub ? SUPPLY_GROUP_SLUGS[hub.group] : SUPPLY_CATEGORY_SLUGS[hub.category]);
export const hubGroup = (hub: SupplyHub): SupplyGroup => ('group' in hub ? hub.group : SUPPLY_CATEGORY_GROUP[hub.category]);

/** Last segment of an item's page — exactly the buyer site's (for `appRoutes.supplies(slug)` and the share link). */
export const supplySlug = (s: { id: string; title: string; city?: string | null; sellerCountry?: string | null; path?: string | null }): string => {
  const path = String(s.path ?? '');
  const fromApi = path.startsWith('/supplies/') ? path.slice('/supplies/'.length) : '';
  return fromApi && fromApi.endsWith(s.id) ? fromApi : publicSupplyPath(s).slice('/supplies/'.length);
};

/* ───────────────────────── Facets ───────────────────────── */

type Facets = Pick<SupplySitemap, 'categories' | 'groups'> | null | undefined;

export const categoryCount = (sitemap: Facets, category: SupplyCategory): number => sitemap?.categories.find((x) => x.category === category)?.count ?? 0;
export const groupCount = (sitemap: Facets, group: SupplyGroup): number => sitemap?.groups.find((x) => x.group === group)?.count ?? 0;

export interface SupplyGroupTile {
  group: SupplyGroup;
  label: string;
  slug: string;
  count: number;
  /** The group's categories that have stock. */
  categories: { category: SupplyCategory; label: string; slug: string; count: number }[];
}

const categoryChip = (sitemap: Facets, category: SupplyCategory) => ({
  category,
  label: SUPPLY_CATEGORY_LABELS[category],
  slug: SUPPLY_CATEGORY_SLUGS[category],
  count: categoryCount(sitemap, category),
});

/** The landing's three group blocks, each with its categories that have live items. */
export const supplyGroupTiles = (sitemap: Facets): SupplyGroupTile[] =>
  SUPPLY_GROUPS.map((group) => ({
    group,
    label: SUPPLY_GROUP_LABELS[group],
    slug: SUPPLY_GROUP_SLUGS[group],
    count: groupCount(sitemap, group),
    categories: supplyCategoriesIn(group)
      .map((c) => categoryChip(sitemap, c))
      .filter((c) => c.count > 0),
  }));

/** The category chips of a hub page: the live categories of its group; `active` marks the page's own. */
export const hubSiblings = (sitemap: Facets, hub: SupplyHub): (SupplyGroupTile['categories'][number] & { active: boolean })[] =>
  supplyCategoriesIn(hubGroup(hub))
    .map((c) => ({ ...categoryChip(sitemap, c), active: 'category' in hub && hub.category === c }))
    .filter((c) => c.count > 0);

/* ───────────────────────── Filters ───────────────────────── */

export type SupplySort = 'price_asc' | 'price_desc' | 'newest';
export const SUPPLY_SORTS: readonly { value: SupplySort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
];

/** The feed's filters — the site's /supplies?q=&brand=&city=&country=&stock=&sort= (+ category / group on the landing only). */
export interface SupplyFilters {
  q?: string;
  brand?: string;
  city?: string;
  /** ISO-2 seller country. */
  country?: string;
  stock?: SupplyStockStatus;
  sort?: SupplySort;
  category?: SupplyCategory;
  group?: SupplyGroup;
}

/** The params the model reads — a change of any of them re-seeds the screen. */
export const SUPPLY_FILTER_KEYS = ['q', 'brand', 'city', 'country', 'stock', 'sort', 'category', 'group'] as const;

/** Route params → filters. `category` / `group` accept the URL slug or the key. Unknown values are dropped, never passed on. */
export const parseSupplyFilters = (params: RouteParams): SupplyFilters => {
  const f: SupplyFilters = {};
  const cat = oneParam(params, 'category');
  const category = cat ? (isSupplyCategory(cat) ? cat : supplyCategoryFromSlug(cat)) : null;
  if (category) f.category = category;
  const grp = oneParam(params, 'group');
  const group = grp ? (isSupplyGroup(grp) ? grp : supplyGroupFromSlug(grp)) : null;
  if (group && !category) f.group = group;
  const brand = oneParam(params, 'brand').slice(0, 60);
  if (brand) f.brand = brand;
  const city = oneParam(params, 'city').slice(0, 60);
  if (city && city !== 'all') f.city = city;
  const country = oneParam(params, 'country').toUpperCase();
  if (/^[A-Z]{2}$/.test(country)) f.country = country;
  const stock = oneParam(params, 'stock');
  if ((SUPPLY_STOCK_STATUSES as readonly string[]).includes(stock)) f.stock = stock as SupplyStockStatus;
  const q = oneParam(params, 'q').slice(0, 60);
  if (q) f.q = q;
  const sort = oneParam(params, 'sort');
  if (SUPPLY_SORTS.some((s) => s.value === sort)) f.sort = sort as SupplySort;
  return f;
};

/**
 * Filters + the page's hub → `GET /api/supplies/feed` query (page / limit added
 * by the caller). The PATH decides the hub: a stray ?category= / ?group= never
 * overrides it. `category` wins over `group` (the API reads only one).
 */
export const supplyFeedQuery = (f: SupplyFilters, hub?: SupplyHub | null): Record<string, string> => {
  const q: Record<string, string> = {};
  const category = hub ? ('category' in hub ? hub.category : undefined) : f.category;
  const group = hub ? ('group' in hub ? hub.group : undefined) : f.group;
  if (category) q.category = category;
  else if (group) q.group = group;
  if (f.brand?.trim()) q.brand = f.brand.trim().slice(0, 60);
  if (f.city?.trim()) q.city = f.city.trim();
  if (f.country) q.country = f.country;
  if (f.stock) q.stock = f.stock;
  if (f.q?.trim()) q.q = f.q.trim().slice(0, 60);
  if (f.sort) q.sort = f.sort;
  return q;
};

/** How many filters the buyer chose (the category / group of a page is not a filter). */
export const supplyFilterCount = (f: SupplyFilters): number => [f.q?.trim(), f.brand, f.city, f.country, f.stock, f.sort].filter(Boolean).length;
export const hasSupplyFilters = (f: SupplyFilters): boolean => supplyFilterCount(f) > 0;

/** Clears the buyer's filters; a landing's ?category= / ?group= scope stays. */
export const clearedSupplyFilters = (f: SupplyFilters): SupplyFilters => ({ ...(f.category ? { category: f.category } : {}), ...(f.group ? { group: f.group } : {}) });

export type SupplyChipKey = 'brand' | 'city' | 'country' | 'sort';

/** "Italy" for "IT"; falls back to the code. */
export const supplyCountryName = (code: string | null | undefined): string => (code ? countryName(code.toUpperCase()) || code.toUpperCase() : '');

/** Short labels of the active filters that have no quick chip of their own — shown in the filter bar. */
export const supplyFilterChips = (f: SupplyFilters): { key: SupplyChipKey; label: string }[] => {
  const chips: { key: SupplyChipKey; label: string }[] = [];
  if (f.brand) chips.push({ key: 'brand', label: f.brand });
  if (f.city) chips.push({ key: 'city', label: f.city });
  if (f.country) chips.push({ key: 'country', label: supplyCountryName(f.country) });
  if (f.sort) chips.push({ key: 'sort', label: SUPPLY_SORTS.find((s) => s.value === f.sort)?.label ?? f.sort });
  return chips;
};

export const withoutSupplyFilter = (f: SupplyFilters, key: SupplyChipKey | 'stock' | 'q'): SupplyFilters => {
  const next = { ...f };
  delete next[key];
  return next;
};

/** The line above the feed: "Latest supplies" · "3 matching items" · "1 item". */
export const supplyCountText = (total: number, filtered: boolean, scoped: boolean): string =>
  !filtered && !scoped ? 'Latest supplies' : `${total.toLocaleString('en-US')} ${filtered ? 'matching ' : ''}item${total === 1 ? '' : 's'}`;

export const SUPPLY_HOW_IT_WORKS: readonly string[] = [
  'Check the brand, specs, price per unit and minimum order on the page.',
  'Send an inquiry with the quantity you need — no login needed.',
  'StoneMarket confirms today’s price, stock and delivery with the seller and calls you back.',
];

/* ───────────────────────── Card and detail text ───────────────────────── */

type Priced = Pick<PublicSupply, 'priceAmount' | 'currency' | 'priceUnit'> & { priceOnRequest?: boolean | null };

/** "Rs 4,500 / piece" · "US$ 12 / litre" · "Price on inquiry" — the shared formatter, the listing's OWN currency. */
export const supplyPrice = (s: Priced): string => formatSupplyPrice(s);
export const supplyPriceOnRequest = (s: Pick<PublicSupply, 'priceAmount' | 'priceOnRequest'>): boolean => !!s.priceOnRequest || s.priceAmount == null || s.priceAmount <= 0;

export const supplyKind = (s: Pick<PublicSupply, 'category'>): string => SUPPLY_CATEGORY_SINGULAR[s.category] ?? 'Supply';
export const supplyStock = (s: Pick<PublicSupply, 'stockStatus'>): string => SUPPLY_STOCK_LABELS[s.stockStatus] ?? '';

/** "Lahore" for a Pakistani seller, else the seller's country name. Never a seller's name. */
export const supplyPlaceLabel = (s: Pick<PublicSupply, 'city' | 'sellerCountry'>): string => s.city || supplyCountryName(s.sellerCountry);

/** "Bosch GWS 750 · Made in Germany" (brand, model and where it is made ARE shown for supplies). */
export const supplyBrandLine = (s: Pick<PublicSupply, 'brand' | 'model' | 'madeIn'>): string =>
  [[s.brand, s.model].filter(Boolean).join(' '), s.madeIn ? `Made in ${supplyCountryName(s.madeIn)}` : null].filter(Boolean).join(' · ');

/** The spec sheet, in the site's order. The seller's own rows sit between "Condition" and "Price"; empty and repeated labels are dropped. */
export const supplySpecs = (s: PublicSupply): [label: string, value: string | number | null][] => {
  const rows: [string, string | number | null][] = [
    ['Type', SUPPLY_CATEGORY_SINGULAR[s.category] ?? null],
    ['Brand', s.brand],
    ['Model', s.model],
    ['Made in', s.madeIn ? supplyCountryName(s.madeIn) : null],
    ['Condition', SUPPLY_CONDITION_LABEL],
    ...(s.specs ?? []).map((x): [string, string] => [String(x.key).trim(), String(x.value).trim()]),
    ['Price', supplyPrice(s)],
    ['Minimum order', supplyMoqLabel(s.moq, s.priceUnit)],
    ['Stock', supplyStock(s)],
    ['Ref', s.refNumber],
  ];
  const seen = new Set<string>();
  return rows.filter(([label]) => {
    const key = label.toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/** Text of the share sheet: title, price and the canonical page on the buyer site. */
export const supplyShareText = (s: Priced & Pick<PublicSupply, 'title'>, url: string): string => `${s.title} — ${supplyPrice(s)}\n${url}?utm_source=app_share`;

/** Prefilled WhatsApp text to the StoneMarket desk (never to a seller). */
export const supplyWhatsAppText = (s: Pick<PublicSupply, 'title' | 'refNumber'>, url: string): string =>
  `Assalam o alaikum, I am interested in this item on StoneMarket: ${s.title}${s.refNumber ? ` (${s.refNumber})` : ''}.\n${url}`;

/* ───────────────────────── Inquiry ───────────────────────── */

export const SUPPLY_MESSAGE_MAX = 2000;
export const SUPPLY_QUANTITY_MAX = 1_000_000;

export const supplyInquiryPlaceholder = (title: string): string => `e.g. Is ${title} in stock? I need it delivered to Lahore — what is the price for this quantity?`;

/** "Quantity (pieces)" — in the listing's price unit. */
export const quantityLabel = (priceUnit: string | null | undefined): string => `Quantity (${supplyUnitWord(priceUnit, 2)})`;
/** Under the quantity box: the minimum order, else "Optional". MOQ is a hint — the API does not enforce it. */
export const quantityHint = (moq: number | null | undefined, priceUnit: string | null | undefined): string =>
  moq && moq >= 1 ? `Min. order ${moq.toLocaleString('en-US')} ${supplyUnitWord(priceUnit, moq)}` : 'Optional';
/** The box starts at the minimum order, as on the site. */
export const initialQuantityText = (moq: number | null | undefined): string => (moq && moq >= 1 ? String(Math.floor(moq)) : '');
/** Typed text → a whole quantity 1 – 1,000,000, or null (the field is optional). */
export const quantityFromText = (raw: string | null | undefined): number | null => {
  const n = parseInt(String(raw ?? '').replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) && n >= 1 && n <= SUPPLY_QUANTITY_MAX ? n : null;
};

export interface SupplyInquiryForm {
  message: string;
  /** The quantity box as typed. */
  quantity: string;
}

export const supplyInquiryProblems = (form: SupplyInquiryForm): { message?: string; quantity?: string } => {
  const problems: { message?: string; quantity?: string } = {};
  const message = form.message.trim();
  if (!message) problems.message = 'Write a short message first';
  else if (message.length > SUPPLY_MESSAGE_MAX) problems.message = 'That message is too long';
  if (form.quantity.trim() && !quantityFromText(form.quantity)) problems.quantity = 'Enter a quantity from 1 to 1,000,000';
  return problems;
};

export interface SupplyInquiryBody {
  listingId: string;
  message: string;
  quantity?: number;
  name?: string;
  phone?: string;
  city?: string;
}

/** Body of `POST /api/supplies/inquiries`. Guest fields only when signed out; the honeypot is never sent. */
export const supplyInquiryPayload = (listingId: string, form: SupplyInquiryForm, signedIn: boolean, guest: GuestContact): SupplyInquiryBody => {
  const quantity = quantityFromText(form.quantity);
  return {
    listingId,
    message: form.message.trim().slice(0, SUPPLY_MESSAGE_MAX),
    ...(quantity ? { quantity } : {}),
    ...guestBody(signedIn, guest),
  };
};

/* ───────────────────────── Thread ───────────────────────── */

/** Status chip of a supplies inquiry — the site's buyer wording (Received · Advisor contacted you · Quote sent · Completed · Closed). */
export const supplyInquiryStatusMeta = (status: string | null | undefined): { label: string; tone: LeadTone } => {
  const meta = leadStatusMeta(status || 'new');
  return { label: meta.label, tone: meta.tone };
};

/** Supplies leads end at won / lost — the API refuses new messages then, so the composer is hidden. */
export const supplyThreadClosed = (status: string | null | undefined): boolean => !supplyInquiryOpen(String(status ?? 'new'));
export const SUPPLY_CLOSED_NOTE = 'This inquiry is closed — send a new one from the item page.';

/** "20 pieces wanted" — null when the buyer gave no quantity. */
export const quantityWantedText = (quantity: number | null | undefined, priceUnit: string | null | undefined): string | null =>
  quantity && quantity > 0 ? `${quantity.toLocaleString('en-US')} ${supplyUnitWord(priceUnit, quantity)} wanted` : null;

/** API messages → bubbles. The other side is "StoneMarket" or "Seller" — never a name. A message that is only a file shows its preview line. */
export const toSupplyThreadMessages = (messages: readonly SupplyInquiryMessage[] | null | undefined): ThreadMessage[] =>
  (messages ?? []).map((m) => ({
    id: m.id,
    body: m.body?.trim() ? m.body : (m.preview?.trim() ?? '') || 'Attachment',
    mine: m.sender === 'buyer',
    author: m.sender === 'buyer' ? undefined : m.sender === 'admin' ? 'StoneMarket' : 'Seller',
    createdAt: m.createdAt,
  }));
