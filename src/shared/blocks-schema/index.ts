/* eslint-disable */
// @generated — synced from the web repo (pakages/blocks-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

import { BLOCKS_VIDEO_MAX_BYTES, BLOCKS_VIDEO_MAX_SECONDS } from "../media-limits";

/**
 * Blocks — ONE section for Pakistani export blocks and foreign import blocks.
 * Own schema constants, separate from listing-schema (domestic stone) and
 * machinery-schema. Shared by the API validators, the seller form, the admin
 * console and the buyer pages.
 *
 * A block listing is deliberately simple: stone name + type, quarry country
 * (always shown — the "Imported only" rule is for stone / furniture retail),
 * grade, typical dimensions, weight, blocks available, price per tonne or per
 * m³ (USD, or PKR for Pakistani sellers), EXW/FOB terms, port, min order,
 * lead time, and a video of the block face. No finish, no thickness, no
 * per-sqft — buyers are processors. RFQ only: no advance, no order.
 */

/** Direction follows the seller's country: Pakistan → export, anywhere else → import. */
export const BLOCK_DIRECTIONS = ["export", "import"] as const;
export type BlockDirection = (typeof BLOCK_DIRECTIONS)[number];
export const BLOCK_DIRECTION_LABELS: Record<BlockDirection, string> = {
  export: "Pakistani blocks",
  import: "Imported blocks",
};
export const directionForCountry = (country: string | null | undefined): BlockDirection =>
  (country ?? "PK").toUpperCase() === "PK" ? "export" : "import";

/** Pakistani sellers may price in PKR; everyone else quotes USD. */
export const BLOCK_CURRENCIES = ["USD", "PKR"] as const;
export type BlockCurrency = (typeof BLOCK_CURRENCIES)[number];
export const blockCurrenciesFor = (country: string | null | undefined): readonly BlockCurrency[] =>
  (country ?? "PK").toUpperCase() === "PK" ? BLOCK_CURRENCIES : (["USD"] as const);

/** Two-level origin filter: Pakistan / Outside Pakistan, then the country. */
export const BLOCK_ORIGINS = ["pk", "abroad"] as const;
export type BlockOrigin = (typeof BLOCK_ORIGINS)[number];
export const BLOCK_ORIGIN_LABELS: Record<BlockOrigin, string> = { pk: "Pakistan", abroad: "Outside Pakistan" };

/** RFQ quantity units. */
export const BLOCK_QUANTITY_UNITS = ["blocks", "tonnes", "m3"] as const;
export type BlockQuantityUnit = (typeof BLOCK_QUANTITY_UNITS)[number];
export const BLOCK_QUANTITY_UNIT_LABELS: Record<BlockQuantityUnit, string> = { blocks: "blocks", tonnes: "tonnes", m3: "m³" };

export const BLOCK_STONE_TYPES = ["marble", "granite", "onyx", "travertine", "limestone", "quartzite", "sandstone", "other"] as const;
export type BlockStoneType = (typeof BLOCK_STONE_TYPES)[number];
export const BLOCK_STONE_TYPE_LABELS: Record<BlockStoneType, string> = {
  marble: "Marble",
  granite: "Granite",
  onyx: "Onyx",
  travertine: "Travertine",
  limestone: "Limestone",
  quartzite: "Quartzite",
  sandstone: "Sandstone",
  other: "Other stone",
};

export const BLOCK_GRADES = ["a", "b", "commercial"] as const;
export type BlockGrade = (typeof BLOCK_GRADES)[number];
export const BLOCK_GRADE_LABELS: Record<BlockGrade, string> = {
  a: "Grade A",
  b: "Grade B",
  commercial: "Commercial",
};

export const BLOCK_PRICE_BASES = ["per_tonne", "per_m3"] as const;
export type BlockPriceBasis = (typeof BLOCK_PRICE_BASES)[number];
export const BLOCK_PRICE_BASIS_LABELS: Record<BlockPriceBasis, string> = {
  per_tonne: "per tonne",
  per_m3: "per m³",
};

export const BLOCK_TERMS_OPTIONS = ["exw", "fob"] as const;
export type BlockTerms = (typeof BLOCK_TERMS_OPTIONS)[number];
export const BLOCK_TERMS_LABELS: Record<BlockTerms, string> = {
  exw: "EXW quarry",
  fob: "FOB port",
};

export const BLOCK_LIMITS = {
  maxPhotos: 8,
  maxVideos: 1,
  maxVideoSeconds: BLOCKS_VIDEO_MAX_SECONDS,
  maxVideoBytes: BLOCKS_VIDEO_MAX_BYTES,
  titleMax: 120,
  descriptionMax: 2000,
  quarryMax: 80,
  portMax: 80,
} as const;

/** Lead-desk pipeline for block-quote requests — same shape as machinery. */
export const BLOCK_INQUIRY_STATUSES = ["new", "contacted", "quoted", "won", "lost"] as const;
export type BlockInquiryStatus = (typeof BLOCK_INQUIRY_STATUSES)[number];
export const BLOCK_INQUIRY_STATUS_LABELS: Record<BlockInquiryStatus, string> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quoted",
  won: "Won",
  lost: "Lost",
};

/** "USD 320 / tonne · FOB Izmir" — or "PKR 45,000 / tonne · EXW quarry" for a Pakistani lot. */
export const formatBlockPrice = (
  amount: number | null | undefined,
  basis: string | null | undefined,
  terms?: string | null,
  port?: string | null,
  currency: string | null = "USD"
): string => {
  if (!amount) return "Price on request";
  const base = `${currency || "USD"} ${amount.toLocaleString("en-US")} / ${basis === "per_m3" ? "m³" : "tonne"}`;
  const t = terms === "fob" ? `FOB${port ? ` ${port}` : ""}` : terms === "exw" ? "EXW quarry" : null;
  return t ? `${base} · ${t}` : base;
};

export const formatBlockDims = (l?: number | null, w?: number | null, h?: number | null): string | null =>
  l && w && h ? `${l} × ${w} × ${h} cm` : null;
