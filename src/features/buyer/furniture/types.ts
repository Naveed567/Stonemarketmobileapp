/**
 * Furniture & decor — the shapes the API sends a buyer
 * (`publicFurniture` in apps/api/src/modules/furniture/furniture.controller.ts and
 * `serialize(…, "buyer")` in furniture-inquiries.controller.ts). A piece never
 * carries who sells it: `seller.label` ("Verified seller — Lahore") is all there is,
 * and the model has no country — an imported piece says "Imported" only.
 */
import type { FurnitureCategory } from '@shared/furniture-schema';

import type { FeedPage } from '@/features/buyer/kit';

export interface FurnitureMedia {
  id: string;
  type: 'image' | 'video';
  url: string;
  fallbackUrl: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  isCover: boolean;
}

export type FurniturePriceType = 'fixed' | 'negotiable' | 'on_request';
export type FurnitureFinish = 'polished' | 'unpolished' | 'honed' | 'brushed' | 'raw';

export interface PublicFurniture {
  id: string;
  refNumber: string | null;
  title: string;
  category: FurnitureCategory;
  stoneUsed: string;
  description: string | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  weightKg: number | null;
  finish: FurnitureFinish | null;
  colour: string | null;
  priceType: FurniturePriceType;
  priceAmount: number | null;
  quantity: number;
  madeToOrder: boolean;
  leadTimeDays: number | null;
  isSample: boolean;
  originType: 'local' | 'imported';
  city: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  coverUrl: string | null;
  /** Canonical path on the buyer site: /furniture/<title>-<city>-<id>. */
  path: string;
  media: FurnitureMedia[];
  seller: { label: string };
}

/** `GET /api/furniture/feed` */
export interface FurnitureFeed extends FeedPage {
  total: number;
  listings: PublicFurniture[];
}

/** `GET /api/furniture/item/:param` */
export interface FurnitureDetail {
  listing: PublicFurniture;
  related: { fromSeller: PublicFurniture[]; similar: PublicFurniture[] };
}

/** `GET /api/furniture/sitemap` — the facets the landing uses (category counts, cities, category × city). */
export interface FurnitureSitemap {
  listings: { id: string; path: string; updatedAt: string }[];
  combos: { category: string; city: string; count: number }[];
  categories: { category: string; count: number }[];
  cities: { city: string; count: number }[];
}

export type FurnitureInquiryStatus = 'new' | 'admin_reviewing' | 'forwarded' | 'converted_to_order' | 'closed';

export interface FurnitureInquiryMessage {
  id: string;
  sender: 'buyer' | 'seller' | 'admin';
  body: string;
  createdAt: string;
}

/** A buyer's furniture inquiry thread (`GET /api/furniture/inquiries/:id`). */
export interface FurnitureInquiry {
  id: string;
  vertical: 'furniture';
  refNumber: string | null;
  status: FurnitureInquiryStatus;
  quantity: number;
  madeToOrder: boolean;
  createdAt: string;
  updatedAt: string;
  listing: {
    id: string;
    refNumber: string | null;
    title: string;
    stoneUsed: string;
    category: FurnitureCategory;
    city: string;
    priceAmount: number | null;
    priceType: FurniturePriceType;
    /** Built by the API with the shared formatter. */
    priceLabel: string;
    quantity: number;
    madeToOrder: boolean;
    coverUrl: string | null;
    path: string;
  };
  messages: FurnitureInquiryMessage[];
}

/** `POST /api/furniture/inquiries` */
export interface FurnitureInquiryCreated {
  inquiry: FurnitureInquiry;
  guest: boolean;
  account: 'new' | 'existing' | null;
}
