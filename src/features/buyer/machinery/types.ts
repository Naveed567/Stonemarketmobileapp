/**
 * Machinery — public shapes (`publicMachinery` in the API's machinery.controller;
 * mirrors the buyer site's utils/machinery.ts). Local data had no machinery rows
 * when this was written: the shapes are typed from the controller.
 *
 * `seller` on the detail payload carries a business name; the app shows only the
 * place (`location` + `sellerCountry`) — a buyer's every contact is StoneMarket.
 */
import type { MachineryCategory, MachineryCondition, MachineryCurrency } from '@shared/machinery-schema';

import type { FeedPage } from '@/features/buyer/kit';

import type { SectionMedia } from './common/media';

export interface PublicMachinery {
  id: string;
  refNumber: string | null;
  title: string;
  category: MachineryCategory;
  make: string | null;
  model: string | null;
  year: number | null;
  condition: MachineryCondition;
  hoursRun: number | null;
  maxCutWidthInch: number | null;
  powerKw: number | null;
  includesParts: boolean;
  /** City the machine sits in — free text `City(Area)`. */
  location: string;
  description: string | null;
  priceAmount: number | null;
  currency: MachineryCurrency;
  machineType: string | null;
  /** ISO-2. */
  sellerCountry: string;
  shippingNote: string | null;
  createdAt: string;
  updatedAt: string;
  coverUrl: string | null;
  /** Buyer-site path: /machinery/<title>-<category>-<id>. */
  path: string;
  media: SectionMedia[];
  /** Detail only. Not rendered by the app (see header). */
  seller?: { businessName: string; city: string; country: string } | null;
}

export interface MachineryFeed extends FeedPage {
  total: number;
  listings: PublicMachinery[];
}

export interface MachineryDetail {
  listing: PublicMachinery;
  related: { fromSeller: PublicMachinery[]; similar: PublicMachinery[] };
}

export interface MachinerySitemap {
  listings: { id: string; path: string; updatedAt: string }[];
  /** category × base city with live stock. */
  combos: { category: string; city: string; count: number }[];
  categories: { category: string; count: number }[];
}

/** `GET /api/machinery/my-inquiries` — a status-only lead (no thread, no quote figures for the buyer). */
export interface MyMachineryInquiry {
  id: string;
  refNumber: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  message: string | null;
  /** A "wanted" request — no listing attached. */
  wanted: boolean;
  listing: {
    id: string;
    refNumber: string | null;
    title: string;
    location: string;
    priceAmount: number | null;
    currency: MachineryCurrency;
    coverUrl: string | null;
    path: string;
  } | null;
}

/** `POST /api/machinery/item/:param/inquiry` and `/wanted` answer this. */
export interface MachineryLeadCreated {
  inquiryId: string;
  refNumber: string | null;
}
