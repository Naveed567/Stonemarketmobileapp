/* eslint-disable */
// @generated — synced from the web repo (pakages/machinery-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

import { MACHINERY_VIDEO_MAX_BYTES, MACHINERY_VIDEO_MAX_SECONDS } from "../media-limits";
/**
 * Machinery vertical — its OWN schema constants, deliberately separate from
 * pakages/listing-schema. Shared by the API validators, the seller form,
 * the admin console and the buyer pages. Nothing here touches stone.
 */

export const MACHINERY_CATEGORIES = [
  "cutting", "polishing", "handling", "parts",
  // Chunk 6a (category catalogue) — additive
  "quarry", "hand_held", "plant",
] as const;
export type MachineryCategory = (typeof MACHINERY_CATEGORIES)[number];
/** URL segment of a category: hyphens, never the raw key (`hand_held` → `hand-held`). */
export const machineryCategorySlug = (c: MachineryCategory | string): string => c.replace(/_/g, "-");
/** Category for a URL segment — the hyphen slug or the raw key (old links); null when it is not a category. */
export const machineryCategoryFromSlug = (s: string): MachineryCategory | null => {
  const key = s.replace(/-/g, "_");
  return (MACHINERY_CATEGORIES as readonly string[]).includes(key) ? (key as MachineryCategory) : null;
};

export const MACHINERY_CATEGORY_LABELS: Record<MachineryCategory, string> = {
  cutting: "Cutting machines",
  polishing: "Polishing machines",
  handling: "Handling & lifting",
  parts: "Machine spare parts",
  quarry: "Quarry machines",
  hand_held: "Hand-held machines",
  plant: "Production lines & plant",
};

/** Roman-Urdu subheads in the same tone as the stone landing pages. */
export const MACHINERY_CATEGORY_SUBHEADS: Record<MachineryCategory, string> = {
  cutting: "Bridge saw, block cutter, wire saw — pathar kaatne ki machinery",
  polishing: "Line polisher, hand polisher — chamak ke liye",
  handling: "Cranes, vacuum lifters, trolleys — slab uthane aur rakhne ke liye",
  parts: "Motors, spindles, bearings, control boards — machine ke spare parts",
  quarry: "Wire saw, drill rig, chain saw, rock splitter — khaan se block nikaalne ke liye",
  hand_held: "Hand cutter, router, grinder, core drill — haath se chalne wali machines",
  plant: "Resin lines, mixers, presses, crushers, scanners — factory ki poori line",
};

export const MACHINERY_CONDITIONS = ["new", "used"] as const;
export type MachineryCondition = (typeof MACHINERY_CONDITIONS)[number];

/**
 * Machine-type taxonomy, per category. Optional on a listing; feeds the
 * `type` filter and the spec table. Slugs are stable — add, never rename.
 * `legacy` types stay readable on old rows but are not offered on a new
 * listing (consumables — blades, segments, wire, abrasives — are Supplies now).
 */
export interface MachineType {
  slug: string;
  label: string;
  legacy?: boolean;
}
export const MACHINERY_TYPES: Record<MachineryCategory, readonly MachineType[]> = {
  cutting: [
    { slug: "bridge_saw", label: "Bridge saw" },
    { slug: "block_cutter", label: "Block cutter" },
    { slug: "gang_saw", label: "Gang saw" },
    { slug: "wire_saw", label: "Wire saw" },
    { slug: "edge_cutter", label: "Edge / trimming cutter" },
    { slug: "cnc_router", label: "CNC router / waterjet" },
    { slug: "other_cutting", label: "Other cutting machine" },
    { slug: "tile_cutter", label: "Tile cutting line / tile saw" },
    { slug: "profiling", label: "Profiling / moulding machine" },
  ],
  polishing: [
    { slug: "line_polisher", label: "Line polisher" },
    { slug: "hand_polisher", label: "Hand / manual polisher" },
    { slug: "calibrating", label: "Calibrating machine" },
    { slug: "edge_polisher", label: "Edge polisher" },
    { slug: "other_polishing", label: "Other polishing machine" },
    { slug: "surface_treatment", label: "Flaming / bush-hammer / brushing machine" },
    { slug: "floor_grinder", label: "Floor grinder / floor polisher" },
    { slug: "floor_cleaner", label: "Floor scrubber / cleaning machine" },
  ],
  handling: [
    { slug: "crane", label: "Overhead crane / gantry" },
    { slug: "vacuum_lifter", label: "Vacuum lifter" },
    { slug: "forklift", label: "Forklift" },
    { slug: "slab_trolley", label: "Slab trolley / A-frame" },
    { slug: "other_handling", label: "Other handling equipment" },
    { slug: "derrick_crane", label: "Derrick / mast crane" },
    { slug: "mobile_crane", label: "Mobile / truck crane" },
    { slug: "lifting_tool", label: "Clamps, lifters & slings" },
  ],
  parts: [
    // Consumables moved to Supplies (Chunk 6b) — kept for existing rows only.
    { slug: "blade", label: "Blades (now under Supplies)", legacy: true },
    { slug: "segment", label: "Diamond segments (now under Supplies)", legacy: true },
    { slug: "abrasive", label: "Abrasives / polishing heads (now under Supplies)", legacy: true },
    { slug: "wire", label: "Diamond wire (now under Supplies)", legacy: true },
    { slug: "spare", label: "Spare parts" },
    { slug: "other_parts", label: "Other machine parts" },
    { slug: "motor_gearbox", label: "Motors & gearboxes" },
    { slug: "spindle_bearing", label: "Spindles & bearings" },
    { slug: "electrical_controls", label: "Control boards & electricals" },
    { slug: "hydraulic_pneumatic", label: "Hydraulics & pneumatics" },
  ],
  quarry: [
    { slug: "drilling_rig", label: "Quarry drill / DTH rig" },
    { slug: "quarry_saw", label: "Quarry block saw (single / double blade)" },
    { slug: "chain_saw", label: "Chain saw (quarry / wall saw)" },
    { slug: "rock_splitter", label: "Rock splitter / hydro-bag" },
    { slug: "heavy_equipment", label: "Excavator, loader & dumper" },
    { slug: "compressor_generator", label: "Air compressor / generator" },
    { slug: "other_quarry", label: "Other quarry equipment" },
  ],
  hand_held: [
    { slug: "hand_cutter", label: "Hand-held cutter / grinder" },
    { slug: "hand_router", label: "Portable router / profiler" },
    { slug: "carving_machine", label: "Carving / engraving machine" },
    { slug: "hand_drill", label: "Core drill / hand drill" },
    { slug: "air_tool", label: "Air (pneumatic) polisher / grinder" },
    { slug: "other_hand_held", label: "Other hand-held machine" },
  ],
  plant: [
    { slug: "resin_line", label: "Resin / epoxy line" },
    { slug: "mixer", label: "Mixer (ring / planetary)" },
    { slug: "press", label: "Vacuum / vibro press" },
    { slug: "material_storage", label: "Raw-material silo / storage" },
    { slug: "auto_feeder", label: "Automatic loader / feeder" },
    { slug: "crusher", label: "Crusher / lump breaker" },
    { slug: "scanner", label: "Slab & tile scanner" },
    { slug: "other_plant", label: "Other plant equipment" },
  ],
};
export const MACHINERY_TYPE_SLUGS = Object.values(MACHINERY_TYPES).flat().map((t) => t.slug);
export const machineTypeLabel = (slug: string | null | undefined): string | null => {
  if (!slug) return null;
  for (const list of Object.values(MACHINERY_TYPES)) {
    const hit = list.find((t) => t.slug === slug);
    if (hit) return hit.label;
  }
  return null;
};
/** Types offered on a listing form: legacy types only when the row already has one. */
export const machineTypeChoices = (category: string | null | undefined, current?: string | null): MachineType[] =>
  ((MACHINERY_TYPES as Record<string, readonly MachineType[]>)[category ?? ""] ?? []).filter((t) => !t.legacy || t.slug === current);
export const typeBelongsToCategory = (slug: string, category: string): boolean =>
  (MACHINERY_TYPES as Record<string, readonly { slug: string }[]>)[category]?.some((t) => t.slug === slug) ?? false;

/** Currencies a machinery listing can be priced in (mirrors seller-schema). */
export const MACHINERY_CURRENCIES = ["PKR", "USD"] as const;
export type MachineryCurrency = (typeof MACHINERY_CURRENCIES)[number];
export const formatMachineryPrice = (amount: number | null | undefined, currency: string | null | undefined): string => {
  if (!amount) return "Price on inquiry";
  const n = amount.toLocaleString("en-US");
  return currency === "USD" ? `US$ ${n}` : `Rs ${n}`;
};

/** Lead-desk pipeline for machinery inquiries (legacy values kept readable). */
export const MACHINERY_INQUIRY_STATUSES = ["new", "contacted", "quoted", "won", "lost", "visit_arranged", "closed"] as const;
export type MachineryInquiryStatus = (typeof MACHINERY_INQUIRY_STATUSES)[number];
export const MACHINERY_INQUIRY_STATUS_LABELS: Record<MachineryInquiryStatus, string> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quoted",
  won: "Won",
  lost: "Lost",
  visit_arranged: "Visit arranged (legacy)",
  closed: "Closed (legacy)",
};
/** The five statuses shown as tabs; legacy ones still selectable on a row. */
export const MACHINERY_INQUIRY_PIPELINE = ["new", "contacted", "quoted", "won", "lost"] as const;

export const MACHINERY_SHIPPING_NOTE_MAX = 300;

export const MACHINERY_LIMITS = {
  maxPhotos: 8,
  maxVideos: 1,
  maxVideoSeconds: MACHINERY_VIDEO_MAX_SECONDS, // 10 minutes — see pakages/media-limits
  maxVideoBytes: MACHINERY_VIDEO_MAX_BYTES, // 1.5 GB
  titleMax: 120,
  descriptionMax: 2000,
} as const;

/**
 * Machinery commission terms — THE one place this text lives. The admin
 * records the version when enabling a seller (agreed on call/WhatsApp);
 * the seller sees the same text when creating a listing.
 * Bump the version whenever the wording changes.
 */
export const MACHINERY_TERMS = {
  version: "2026-09-v1",
  title: "StoneMarket Machinery Listing Terms",
  points: [
    "StoneMarket lists your machine and handles buyer inquiries; buyers contact you only through StoneMarket.",
    "A commission of 3% of the final sale price is payable to StoneMarket when a buyer introduced by StoneMarket completes a purchase, on-site visit or not.",
    "You confirm you own the machine or are authorised to sell it, and that condition, hours and specifications listed are accurate to the best of your knowledge.",
    "StoneMarket may arrange buyer visits with your agreement; you decide the sale terms, delivery and payment directly with the buyer.",
    "Listings are reviewed by StoneMarket before going live and may be removed if inaccurate or sold.",
  ],
} as const;
