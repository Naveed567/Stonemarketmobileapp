/**
 * Blocks — public shapes (`publicBlock` in the API's blocks.public.ts; mirrors
 * the buyer site's utils/blocks.ts and docs/mobile/API.md "Blocks — buyer / public").
 *
 * `seller` on the detail payload carries a business name; the app shows only
 * the place — a buyer's every contact is StoneMarket.
 */
import type { BlockDirection, BlockGrade, BlockOrigin, BlockPriceBasis, BlockStoneType, BlockTerms } from '@shared/blocks-schema';

import type { FeedPage } from '@/features/buyer/kit';
import type { SectionMedia } from '@/features/buyer/machinery/common/media';

export interface PublicBlock {
  id: string;
  refNumber: string | null;
  title: string;
  stoneName: string;
  stoneType: BlockStoneType;
  /** ISO-2 quarry country — always present, always shown for blocks. */
  originCountry: string;
  /** export = Pakistani lot, import = a lot abroad. */
  direction: BlockDirection;
  currency: 'USD' | 'PKR';
  /** City where the blocks sit. */
  location: string | null;
  quarry?: string | null;
  grade: BlockGrade;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  avgWeightTonnes?: number | null;
  blocksAvailable: number;
  priceAmount: number | null;
  priceBasis: BlockPriceBasis;
  terms: BlockTerms;
  port?: string | null;
  minOrderBlocks: number;
  leadTimeDays?: number | null;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
  coverUrl: string | null;
  /** Buyer-site path: /blocks/<title>-<country>-<id>. */
  path: string;
  media: SectionMedia[];
  /** Detail only. Only the place is rendered (see header). */
  seller?: { businessName: string; city: string; country: string } | null;
}

export interface BlockFeed extends FeedPage {
  total: number;
  listings: PublicBlock[];
}

export interface BlockDetail {
  listing: PublicBlock;
  related: { fromSeller: PublicBlock[]; similar: PublicBlock[] };
  /** Live domestic stone listings of the same stone name — cross-link only when > 0. */
  domesticListings: number;
}

/** `GET /api/blocks/sitemap` — the facets behind the filters. */
export interface BlockSitemap {
  stoneTypes?: { stoneType: string; count: number }[];
  /** ISO-2 quarry countries with live lots, PK included. */
  origins?: { country: string; count: number }[];
  originGroups?: Record<BlockOrigin, number>;
  cities?: { city: string; count: number }[];
}

/** `POST /api/blocks/item/:param/inquiry` answers this. */
export interface BlockLeadCreated {
  inquiryId: string;
  refNumber: string | null;
}
