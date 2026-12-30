/** Stone listing rows as the seller routes return them (`apps/api/src/modules/listings/listings.controller.ts`). */
import type { SellerMediaRow } from '@/features/media';
import type { AnyPriceUnit, CHIP_SURFACES, ORIGIN_TYPES, PRICE_TYPES, ProductType, STONE_FINISHES, STONE_FORMS, StoneCategory } from '@shared/listing-schema';

import type { ListingStatus } from '../kit';

export type StonePriceType = (typeof PRICE_TYPES)[number];
export type StoneFinish = (typeof STONE_FINISHES)[number];
export type StoneForm = (typeof STONE_FORMS)[number];
export type StoneOrigin = (typeof ORIGIN_TYPES)[number];
export type ChipSurface = (typeof CHIP_SURFACES)[number];

/** The raw `Listing` row — what `POST /api/listings`, `PUT /api/listings/:id` and the status routes answer with (no media). */
export interface SellerListingBase {
  id: string;
  refNumber: string | null;
  title: string;
  description: string | null;
  stoneCategory: StoneCategory;
  stoneName: string;
  brand: string | null;
  originType: StoneOrigin | null;
  originCountry: string | null;
  originCity: string | null;
  applications: string[] | null;
  form: StoneForm;
  finish: StoneFinish;
  /** Null on old rows — read it with `productTypeOf`. */
  productType: ProductType | null;
  baseColour: string | null;
  secondaryColour: string | null;
  surface: ChipSurface | null;
  sizeRangesMm: string[] | null;
  bagWeightKg: number | null;
  priceType: StonePriceType;
  priceAmount: number | null;
  priceUnit: AnyPriceUnit | null;
  thicknessMm: number | null;
  sizeDescription: string | null;
  availableQuantity: string | null;
  city: string;
  status: ListingStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `GET /api/listings/mine/:id` — the row with its media (unsorted; no `coverUrl`). */
export interface SellerListing extends SellerListingBase {
  media: SellerMediaRow[];
}

/** `GET /api/listings/mine` — plus the cover the buyer site shows. */
export interface SellerListingRow extends SellerListing {
  coverUrl: string | null;
}

/**
 * The body of `POST /api/listings` and `PUT /api/listings/:id` — key for key
 * the seller web form's `buildPayload`. A key that is left out is "not sent"
 * (the API keeps what it has); `null` clears where the API reads null.
 */
export interface ListingPayload {
  productType: ProductType;
  form: StoneForm;
  title: string;
  description: string | null;
  stoneCategory: StoneCategory;
  stoneName: string;
  brand: string | null;
  baseColour: string | null;
  secondaryColour: string | null;
  originType: StoneOrigin;
  originCountry: string | null;
  originCity: string | null;
  applications: string[];
  priceType: StonePriceType;
  city: string;
  finish?: StoneFinish;
  surface?: ChipSurface;
  sizeRangesMm?: string[];
  priceAmount?: number;
  priceUnit?: AnyPriceUnit;
  bagWeightKg?: number;
  thicknessMm?: number;
  sizeDescription?: string;
  availableQuantity?: string;
}

export type ListingOp = 'submit' | 'archive' | 'sold' | 'unarchive' | 'delete';
