/**
 * Shapes of the stone-profile API (`apps/api/src/modules/stones/stones.service.ts`:
 * hubPayload, cityPayload, colourPayload, rateListPayload) and of the feeds the
 * category screen reads. Mirrors the buyer site's `utils/stones.ts`.
 */
import type { RateChange, RateSections, RateStoneRef, StoneRow } from '@shared/stone-schema';

import type { PublicListing } from '@/features/listings/types';

import type { PriceRange, TypicalRange } from './prices';

export interface StoneProfilePublic {
  slug: string;
  name: string;
  category: string;
  colour: string | null;
  intro: string | null;
  /** Grade section labels. */
  sections: string[];
  featured: boolean;
  updatedAt: string;
}

export interface CityPriceRow {
  city: string;
  count: number;
  min: number | null;
  max: number | null;
}

export interface RelatedStone {
  slug: string;
  name: string;
  category: string;
  colour: string | null;
  count: number;
  range: PriceRange | null;
  coverUrl: string | null;
}

export interface StoneFaq {
  q: string;
  a: string;
}

/** GET /api/stones/:slug */
export interface StoneHub {
  profile: StoneProfilePublic;
  /** Up to 48. */
  listings: PublicListing[];
  total: number;
  /** One unlabelled section when the stone has no grades. */
  sections: { label: string; listings: PublicListing[] }[];
  priceByCity: CityPriceRow[];
  /** True min / max per sq ft. */
  range: PriceRange | null;
  /** Outliers dropped — what headlines print. */
  typical: TypicalRange | null;
  cities: string[];
  alsoKnownAs: string[];
  related: RelatedStone[];
  faq: StoneFaq[];
  faqEdited: boolean;
  introSource: 'auto' | 'written';
}

/** GET /api/stones/:slug/city/:city */
export interface StoneCityHub {
  profile: StoneProfilePublic;
  city: string;
  listings: PublicListing[];
  total: number;
  range: PriceRange | null;
  typical: TypicalRange | null;
  otherCities: CityPriceRow[];
}

/** GET /api/stones/colour/:category/:colour */
export interface ColourHub {
  category: string;
  colour: string;
  profiles: RelatedStone[];
  total: number;
  range: PriceRange | null;
}

export interface RateListStone {
  slug: string;
  name: string;
  colour: string | null;
  count: number;
  range: PriceRange | null;
  cities: CityPriceRow[];
}

export interface RateListChanges {
  /** Snapshot month key, "2026-11". */
  since: string;
  up: RateChange[];
  down: RateChange[];
  added: RateStoneRef[];
}

export type RateListSections = RateSections & {
  popularMarble: StoneRow[];
  popularGranite: StoneRow[];
  /** null in the first month. */
  changes: RateListChanges | null;
};

/** GET /api/stones/rate-list */
export interface RateList {
  categories: { category: string; stones: RateListStone[] }[];
  sections?: RateListSections;
  totals: { stones: number; pricedStones: number; listings: number; range: PriceRange | null };
  generatedAt: string;
}

/**
 * A row of a non-stone feed as the category screen's light card reads it —
 * only the fields every section's public serialiser shares, plus the few each
 * adds (machinery / blocks / furniture `publicX`, services `publicFixer`).
 * `path` is the item's own page on the site = its route in the app.
 */
export interface SectionFeedItem {
  id: string;
  path: string;
  title?: string;
  coverUrl?: string | null;
  // machinery
  condition?: string | null;
  year?: number | null;
  location?: string | null;
  currency?: string | null;
  sellerCountry?: string | null;
  // blocks
  stoneName?: string;
  originCountry?: string;
  priceBasis?: string | null;
  terms?: string | null;
  port?: string | null;
  blocksAvailable?: number | null;
  // furniture
  city?: string | null;
  priceType?: string;
  priceAmount?: number | null;
  // services (provider card — never a phone)
  displayName?: string;
  serviceType?: string;
  cities?: string[];
  rateLabel?: string;
  verified?: boolean;
  ratingAvg?: number | null;
  ratingCount?: number;
  photoUrl?: string | null;
}

export interface SectionFeedPage {
  page: number;
  total: number;
  hasMore: boolean;
  items: SectionFeedItem[];
}
