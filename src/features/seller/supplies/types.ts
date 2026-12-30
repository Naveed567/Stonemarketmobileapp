/**
 * Supply rows as the seller routes return them — the raw `SupplyListing`
 * document plus `media`, `seller`, `coverUrl` (web repo:
 * `apps/api/src/modules/supplies/supplies.controller.ts`, `mySupplies` /
 * `mySupplyOne` / `updateSupply`). The list adds the inquiry COUNTS; a buyer's
 * details never reach the seller.
 */
import type { SellerMediaRow } from '@/features/media';
import type { SupplySpec } from '@shared/supplies-schema';

/** `approved_pending_encode` and `sold` are in the enum, but no supplies route sets them. */
export type SupplyStatus = 'draft' | 'pending_review' | 'approved_pending_encode' | 'active' | 'rejected' | 'sold' | 'archived';

export interface SupplyRow {
  id: string;
  refNumber: string | null;
  title: string;
  category: string;
  brand: string | null;
  model: string | null;
  /** ISO-2 — shown to buyers ("Made in Italy"). */
  madeIn: string | null;
  description: string | null;
  specs: SupplySpec[] | null;
  /** Null when the price is on inquiry. */
  priceAmount: number | null;
  /** Set by the API from the seller profile — never by the form. */
  currency: string | null;
  priceUnit: string;
  priceOnRequest: boolean;
  moq: number | null;
  stockStatus: string;
  city: string | null;
  sellerCountry?: string | null;
  status: SupplyStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  /** Absent on the answers of `POST /`, `/submit`, `/archive`, `/unarchive` (the bare document). */
  media?: SellerMediaRow[];
  coverUrl?: string | null;
  /** `GET /mine` and `GET /mine/:id` only. */
  priceLabel?: string;
  path?: string;
  /** List only. */
  inquiryCount?: number;
  /** List only: inquiries StoneMarket has passed on to the seller (they have a thread). */
  forwardedInquiryCount?: number;
}

export type SupplyOp = 'submit' | 'archive' | 'unarchive' | 'delete';
