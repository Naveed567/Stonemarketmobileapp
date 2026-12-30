/**
 * Block-lot rows as the seller routes return them — the raw `BlockListing`
 * document plus `media`, `seller`, `coverUrl` (web repo:
 * `apps/api/src/modules/blocks/blocks.controller.ts`, `myBlocks` /
 * `myBlockOne` / `updateBlock`). The list adds the quote-request COUNTS;
 * buyers' details never reach the seller.
 */
import type { SellerMediaRow } from '@/features/media';

export type BlockStatus = 'draft' | 'pending_review' | 'active' | 'rejected' | 'archived';

export interface BlockRow {
  id: string;
  refNumber: string | null;
  title: string;
  stoneName: string;
  stoneType: string;
  /** ISO-2 quarry country — always shown to buyers. */
  originCountry: string;
  quarry: string | null;
  grade: string;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  avgWeightTonnes: number | null;
  blocksAvailable: number;
  priceAmount: number | null;
  priceBasis: string;
  currency: string | null;
  terms: string;
  port: string | null;
  minOrderBlocks: number | null;
  leadTimeDays: number | null;
  description: string | null;
  /** Set by the API from the seller's country — never by the form. */
  direction?: 'export' | 'import' | null;
  sellerCountry?: string | null;
  sellerCity?: string | null;
  status: BlockStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  /** Absent on the answers of `POST /` and `POST /:id/submit` (the bare document). */
  media?: SellerMediaRow[];
  coverUrl?: string | null;
  /** List only. */
  inquiryCount?: number;
  /** List only: quote requests the StoneMarket desk is still working on. */
  openInquiryCount?: number;
}
