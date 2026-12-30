/**
 * Light shapes of the section feeds the search screen reads — only the fields
 * a result row shows. Full shapes live with each section's own feature.
 * Sources: `publicMachinery` (machinery.controller), `publicBlock`
 * (blocks.public.ts), `publicSupply` (supplies.public.ts). The feeds also send
 * a `seller` object; the search rows never read it.
 */
import type { FeedPage } from '@/features/buyer/kit';

export interface MachineryHit {
  id: string;
  title: string;
  category: string;
  machineType?: string | null;
  make?: string | null;
  model?: string | null;
  year?: number | null;
  condition: 'new' | 'used';
  location: string;
  priceAmount: number | null;
  currency: string;
  coverUrl: string | null;
  /** "/machinery/<slug>-<id>" */
  path: string;
}

export interface BlockHit {
  id: string;
  title: string;
  stoneName: string;
  stoneType: string;
  /** ISO-2 or a country name — always shown for blocks. */
  originCountry: string;
  grade: string;
  location: string | null;
  blocksAvailable: number;
  priceAmount: number | null;
  priceBasis: string;
  terms: string;
  port?: string | null;
  currency: string;
  coverUrl: string | null;
  /** "/blocks/<slug>-<id>" */
  path: string;
}

export interface SupplyHit {
  id: string;
  title: string;
  category: string;
  brand: string | null;
  model: string | null;
  madeIn: string | null;
  /** Finished price text from the API (`formatSupplyPrice`). */
  priceLabel: string;
  priceOnRequest: boolean;
  stockStatus: string;
  city: string | null;
  sellerCountry: string;
  coverUrl: string | null;
  /** "/supplies/<slug>-<id>" */
  path: string;
}

export interface SectionFeed<T> extends FeedPage {
  total: number;
  listings: T[];
}

/** One result row of a section scope, ready to draw. */
export interface SectionRow {
  id: string;
  title: string;
  /** Finished price text. */
  price: string;
  priceOnRequest: boolean;
  /** Small facts under the title ("Used · 2019 · Breton"). */
  facts: string;
  /** Where it is ("Lahore", "Turkey"). */
  place: string;
  coverUrl: string | null;
  /** In-app path of the item's detail screen. */
  route: string;
}
