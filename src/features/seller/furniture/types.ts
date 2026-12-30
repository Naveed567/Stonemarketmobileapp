/** Furniture & decor rows as the seller routes return them (`apps/api/src/modules/furniture/furniture.controller.ts`). */
import type { SellerMediaRow } from '@/features/media';
import type { FURNITURE_FINISHES, FURNITURE_ORIGIN_TYPES, FURNITURE_PRICE_TYPES, FurnitureCategory } from '@shared/furniture-schema';

import type { ListingStatus } from '../kit';

export type FurniturePriceType = (typeof FURNITURE_PRICE_TYPES)[number];
export type FurnitureFinish = (typeof FURNITURE_FINISHES)[number];
export type FurnitureOrigin = (typeof FURNITURE_ORIGIN_TYPES)[number];

/** The Prisma row; `POST /api/furniture` returns exactly this (no media, no cover). */
export interface FurnitureBase {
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
  originType: FurnitureOrigin;
  city: string;
  status: ListingStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `GET /api/furniture/mine/:id`, `PUT /api/furniture/:id` — with media and the cover. */
export interface FurnitureRow extends FurnitureBase {
  media: SellerMediaRow[];
  coverUrl: string | null;
}

/** `GET /api/furniture/mine` — plus inquiry counts (never the buyer). */
export interface FurnitureListRow extends FurnitureRow {
  inquiryCount?: number;
  /** Inquiries StoneMarket has forwarded or turned into an order. */
  openInquiryCount?: number;
}

/** The body of `POST /api/furniture` and `PUT /api/furniture/:id` (null clears an optional field). */
export interface FurniturePayload {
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
  originType: FurnitureOrigin;
  city: string;
}

export type FurnitureOp = 'submit' | 'archive' | 'sold' | 'unarchive' | 'delete';
