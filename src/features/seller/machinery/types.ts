/**
 * Machinery rows as the seller routes return them — the raw `MachineryListing`
 * document plus `media`, `seller`, `coverUrl` (web repo:
 * `apps/api/src/modules/machinery/machinery.controller.ts`, `myMachinery` /
 * `myMachineryOne` / `updateMachinery`). The list adds the inquiry COUNTS;
 * buyers' details never reach the seller.
 */
import type { SellerMediaRow } from '@/features/media';

export type MachineryStatus = 'draft' | 'pending_review' | 'active' | 'rejected' | 'archived';

export interface MachineryRow {
  id: string;
  refNumber: string | null;
  title: string;
  category: string;
  machineType: string | null;
  condition: string;
  make: string | null;
  model: string | null;
  year: number | null;
  hoursRun: number | null;
  maxCutWidthInch: number | null;
  powerKw: number | null;
  includesParts: boolean;
  location: string;
  description: string | null;
  priceAmount: number | null;
  currency: string | null;
  shippingNote: string | null;
  sellerCountry?: string | null;
  sellerCity?: string | null;
  status: MachineryStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  /** Absent on the answers of `POST /` and `POST /:id/submit` (the bare document). */
  media?: SellerMediaRow[];
  coverUrl?: string | null;
  /** List only. */
  inquiryCount?: number;
  /** List only: inquiries the StoneMarket desk is still working on. */
  openInquiryCount?: number;
}
