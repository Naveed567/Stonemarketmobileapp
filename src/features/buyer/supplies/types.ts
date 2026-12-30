/**
 * Supplies — the shapes the API sends a buyer (`publicSupply` and
 * `serializeSupplyInquiry(…, "buyer")` in apps/api/src/modules/supplies/supplies.public.ts;
 * mirrors the buyer site's utils/supplies.ts). Brand, model and "Made in" ARE
 * public; the seller never is — `seller.label` ("Verified seller — Lahore") is
 * all there is, and every CTA goes to StoneMarket.
 */
import type { SupplyCategory, SupplyGroup, SupplyInquiryStatus, SupplyStockStatus } from '@shared/supplies-schema';

import type { FeedPage } from '@/features/buyer/kit';

import type { SectionMedia } from '../machinery/common/media';

export interface PublicSupply {
  id: string;
  refNumber: string | null;
  title: string;
  category: SupplyCategory;
  brand: string | null;
  model: string | null;
  /** ISO-2 country of manufacture. */
  madeIn: string | null;
  description: string | null;
  specs: { key: string; value: string }[];
  /** null when the price is on request. */
  priceAmount: number | null;
  currency: string;
  priceUnit: string;
  priceOnRequest: boolean;
  /** Built by the API with the shared formatter ("Rs 4,500 / piece", "Price on inquiry"). */
  priceLabel: string;
  moq: number | null;
  moqLabel: string | null;
  stockStatus: SupplyStockStatus;
  /** Base city (Pakistani sellers) or null. */
  city: string | null;
  /** ISO-2. */
  sellerCountry: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  coverUrl: string | null;
  /** Buyer-site path: /supplies/<title>-<city|country>-<id>. */
  path: string;
  media: SectionMedia[];
  seller: { label: string };
}

/** `GET /api/supplies/feed` */
export interface SupplyFeed extends FeedPage {
  total: number;
  listings: PublicSupply[];
}

/** `GET /api/supplies/item/:param` */
export interface SupplyDetail {
  listing: PublicSupply;
  related: { fromSeller: PublicSupply[]; similar: PublicSupply[] };
}

/** `GET /api/supplies/sitemap` — the facet source of the tiles and the filter pickers. */
export interface SupplySitemap {
  total: number;
  listings: { id: string; path: string; updatedAt: string }[];
  categories: { category: SupplyCategory; count: number }[];
  groups: { group: SupplyGroup; count: number }[];
  /** Pakistani sellers' base cities only. */
  cities: { city: string; count: number }[];
  countries: { country: string; count: number }[];
  /** Top 50. */
  brands: { brand: string; count: number }[];
}

export interface SupplyInquiryMessage {
  id: string;
  sender: 'buyer' | 'seller' | 'admin';
  body: string;
  createdAt: string;
  /** Photos / videos / voice notes (the app shows `preview` for them). */
  attachments?: unknown[];
  /** The text, else "📷 Photo" / "🎤 Voice message (0:07)". */
  preview?: string | null;
}

/** A buyer's supplies inquiry thread (`GET /api/supplies/inquiries/:id`). No quote figures for the buyer. */
export interface SupplyInquiry {
  id: string;
  vertical: 'supplies';
  refNumber: string | null;
  status: SupplyInquiryStatus;
  /** In the listing's price unit; null when the buyer gave none. */
  quantity: number | null;
  createdAt: string;
  updatedAt: string;
  /** null when the item was deleted. */
  listing: {
    id: string;
    refNumber: string | null;
    title: string;
    category: SupplyCategory;
    brand: string | null;
    city: string | null;
    priceAmount: number | null;
    currency: string;
    priceUnit: string;
    priceLabel: string;
    coverUrl: string | null;
    path: string;
  } | null;
  messages: SupplyInquiryMessage[];
}

/** `POST /api/supplies/inquiries` */
export interface SupplyInquiryCreated {
  inquiry: SupplyInquiry;
  refNumber: string | null;
  guest: boolean;
  account: 'new' | 'existing' | null;
}
