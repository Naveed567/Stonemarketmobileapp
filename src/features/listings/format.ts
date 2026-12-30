/**
 * Listing text — the same wording as the buyer site
 * (`apps/user-ui/src/utils/format.ts`), built on the shared helpers. Prices are
 * shown in the listing's own currency; the app never converts.
 */
import { breadcrumb, matchListing } from '@shared/catalog-schema';
import { PRODUCT_RULES, PRODUCT_TYPE_LABELS, priceUnitText, productTypeOf } from '@shared/listing-schema';
import { stoneSlug } from '@shared/stone-schema';

import type { ListingMedia, PublicListing } from './types';

const LEGACY_UNITS = ['per_sqft', 'per_ton', 'per_piece'];
const LEGACY_FORM_TYPES = ['slab', 'tile', 'block', 'finished_piece'];

/** "/sq ft" · "/ton" · "/piece" for the three original units; " / bag (50 kg)", " / kg", " / running ft", " / cft" for the newer ones. */
export const priceUnitSuffix = (unit: string | null | undefined, bagWeightKg?: number | null): string => {
  const text = priceUnitText(unit, bagWeightKg);
  if (!unit || !text) return '';
  return LEGACY_UNITS.includes(unit) ? `/${text}` : ` / ${text}`;
};

/** 1500 → "1,500" (no locale dependence — Hermes builds differ). */
export const groupThousands = (amount: number): string => String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

type Priced = Pick<PublicListing, 'priceAmount' | 'priceUnit' | 'priceType' | 'bagWeightKg'>;

export const isPriceOnRequest = (listing: Pick<Priced, 'priceAmount' | 'priceType'>): boolean =>
  listing.priceType === 'on_request' || listing.priceAmount == null;

/** "Rs 1,500/sq ft" · "Rs 950 / bag (50 kg) (negotiable)" · "Price on request". */
export const formatListingPrice = (listing: Priced): string => {
  if (isPriceOnRequest(listing)) return 'Price on request';
  const base = `Rs ${groupThousands(listing.priceAmount as number)}${priceUnitSuffix(listing.priceUnit, listing.bagWeightKg)}`;
  return listing.priceType === 'negotiable' ? `${base} (negotiable)` : base;
};

/** "sintered_stone" → "Sintered Stone". */
export const titleCase = (value: string): string =>
  value
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

/** What is being sold: "Slab", "Tile", "Finished Piece", "Marble chips" … */
export const productLabel = (listing: Pick<PublicListing, 'productType' | 'form'>): string => {
  const type = productTypeOf(listing);
  return type === 'finished_piece' ? 'Finished Piece' : PRODUCT_TYPE_LABELS[type];
};

/**
 * Spec rows of the detail page, in the web's order. Rows without a value are
 * left out. Origin country shows as "Imported — <country>" exactly as on the web.
 */
export const listingSpecs = (listing: PublicListing): [label: string, value: string][] => {
  const type = productTypeOf(listing);
  const rows: [string, string | null | undefined][] = [
    ['Category', titleCase(listing.stoneCategory)],
    ['Stone name', listing.stoneName],
    ['Brand', listing.brand],
    [
      'Origin',
      listing.originType === 'imported'
        ? listing.originCountry
          ? `Imported — ${listing.originCountry}`
          : 'Imported'
        : listing.originCity
          ? `Pakistan — ${listing.originCity}`
          : null,
    ],
    [LEGACY_FORM_TYPES.includes(type) ? 'Form' : 'Product type', productLabel(listing)],
    ['Colour', listing.baseColour ? `${titleCase(listing.baseColour)}${listing.secondaryColour ? ` with ${listing.secondaryColour} veining` : ''}` : null],
    ['Finish', PRODUCT_RULES[type].finish && listing.finish ? titleCase(listing.finish) : null],
    ['Surface', listing.surface ? titleCase(listing.surface) : null],
    ['Size range', listing.sizeRangesMm?.length ? `${listing.sizeRangesMm.join(', ')} mm` : null],
    ['Bag weight', listing.priceUnit === 'per_bag' && listing.bagWeightKg ? `${listing.bagWeightKg} kg` : null],
    ['Thickness', listing.thicknessMm ? `${listing.thicknessMm} mm` : null],
    ['Size', listing.sizeDescription],
    ['Available quantity', listing.availableQuantity],
    ['City', listing.city],
    ['Price', formatListingPrice(listing)],
    ['Ref', listing.refNumber],
  ];
  return rows.filter((row): row is [string, string] => typeof row[1] === 'string' && row[1].trim().length > 0);
};

/** Detail-page media order: videos first (the web does the same), then the cover, then the other photos. */
export const orderedMedia = (media: readonly ListingMedia[] | null | undefined): ListingMedia[] => {
  const list = media ?? [];
  const videos = list.filter((m) => m.type === 'video');
  const images = list.filter((m) => m.type === 'image').sort((a, b) => Number(b.isCover) - Number(a.isCover));
  return [...videos, ...images];
};

export const hasVideo = (listing: Pick<PublicListing, 'media'>): boolean => !!listing.media?.some((m) => m.type === 'video');

/** "2026-11-26T05:54:43Z" → "3d ago" / "26 Nov 2026". */
export const timeAgo = (iso: string, now: number = Date.now()): string => {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const seconds = Math.floor((now - then) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const d = new Date(then);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/* ───────────── detail-page lines (the buyer site's listing page) ───────────── */

export interface TrailCrumb {
  label: string;
  /** Catalogue node slug — the app opens it at `appRoutes.category(slug)`. */
  slug: string;
}

/**
 * The catalogue trail above a stone listing's title — a port of the buyer
 * site's `stoneListingTrail` (`utils/catalog.ts`): the deepest product node
 * ("Stone products › Pavers") when the listing is a product type with its own
 * node, else the material path ("Natural stone › Marble"). Stone nodes only.
 */
export const stoneListingTrail = (listing: { stoneCategory?: string | null; productType?: string | null; form?: string | null }): TrailCrumb[] => {
  const keys = matchListing('stone', listing);
  const depth = (key: string) => breadcrumb(key).length;
  const pick = (group: string) => keys.filter((k) => k !== group && breadcrumb(k)[0]?.key === group).sort((a, b) => depth(b) - depth(a))[0];
  const key = pick('stone_products') ?? pick('natural_stone') ?? pick('engineered_stone');
  if (!key) return [];
  return breadcrumb(key).map((n) => ({ label: n.shortLabel ?? n.label, slug: n.slug }));
};

/** The hub a listing is filed under ("Marble Chips" for loose material) and the slug the API resolves to its canonical hub. */
export const listingHub = (listing: Pick<PublicListing, 'hubName' | 'stoneName'>): { name: string; slug: string } => {
  const name = listing.hubName?.trim() || listing.stoneName;
  return { name, slug: stoneSlug(name) };
};

/** "Imported from Italy" · "Quarried in Ziarat" — null when the seller gave neither. */
export const originLine = (listing: Pick<PublicListing, 'originType' | 'originCountry' | 'originCity'>): string | null => {
  if (listing.originType === 'imported') return listing.originCountry ? `Imported from ${listing.originCountry}` : null;
  return listing.originCity ? `Quarried in ${listing.originCity}` : null;
};

/** Heading of the applications list: loose material is "Used for", everything else "Suitable for". */
export const usesHeading = (listing: Pick<PublicListing, 'productType' | 'form'>): string =>
  PRODUCT_RULES[productTypeOf(listing)].uses === 'chips' ? 'Used for' : 'Suitable for';

/** Share-sheet title — the buyer site's: "Ziarat White — Lahore | StoneMarket". */
export const shareTitle = (listing: Pick<PublicListing, 'stoneName' | 'city'>): string => `${listing.stoneName} — ${listing.city} | StoneMarket`;

/**
 * WhatsApp text to the StoneMarket desk from a listing: the site's opening
 * line plus which listing it is about (the desk matches it by the SM- ref).
 */
export const listingWhatsAppText = (listing: Pick<PublicListing, 'title' | 'refNumber'>): string =>
  `Assalam o alaikum, I want to ask about stone on StoneMarket: ${listing.title}${listing.refNumber ? ` (${listing.refNumber})` : ''}`;

/** The first video of a listing (reels and the "Watch in Reels" link play this one). */
export const firstVideo = (listing: Pick<PublicListing, 'media'>): ListingMedia | null => listing.media?.find((m) => m.type === 'video' && !!m.url) ?? null;
