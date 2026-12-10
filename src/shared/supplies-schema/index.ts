/* eslint-disable */
// @generated — synced from the web repo (pakages/supplies-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Supplies — tools & abrasives, adhesives & chemicals, installation &
 * accessories. Shared constants for the API and the three UIs. PURE; tested in
 * supplies-schema.test.ts:
 *   npx ts-node -T -P prisma/tsconfig.json pakages/supplies-schema/supplies-schema.test.ts
 *
 * A seller LINE (SUPPLIES, worldwide, own terms) on its own collections
 * (SupplyListing / SupplyMedia / SupplyInquiry, refs SP-1001…). Leads only:
 * buyers send an inquiry, StoneMarket quotes — no order model yet.
 *
 * Consumables (blades, segments, wire & beads, router bits, pads) live HERE;
 * machinery "parts" is for machine spare parts only (motors, spindles…).
 * Brand and country of manufacture ARE shown for supplies (unlike the
 * stone / furniture "Imported" rule).
 */
import { SUPPLIES_VIDEO_MAX_BYTES, SUPPLIES_VIDEO_MAX_SECONDS } from "../media-limits";

/* ---------------- groups + categories ---------------- */

/** Top groups — the keys equal the catalogue's top nodes (pakages/catalog-schema). */
export const SUPPLY_GROUPS = ["tools_abrasives", "adhesives_chemicals", "installation_accessories"] as const;
export type SupplyGroup = (typeof SUPPLY_GROUPS)[number];

export const SUPPLY_GROUP_LABELS: Record<SupplyGroup, string> = {
  tools_abrasives: "Tools & abrasives",
  adhesives_chemicals: "Adhesives & chemicals",
  installation_accessories: "Installation & accessories",
};
export const SUPPLY_GROUP_SLUGS: Record<SupplyGroup, string> = {
  tools_abrasives: "tools-abrasives",
  adhesives_chemicals: "adhesives-chemicals",
  installation_accessories: "installation-accessories",
};

export const SUPPLY_CATEGORIES = [
  // tools & abrasives
  "blades_discs",
  "segments",
  "wire_saw",
  "router_bits",
  "abrasives_pads",
  "drill_bits",
  "hand_tools",
  "sandblasting",
  // adhesives & chemicals
  "adhesives_epoxy",
  "sealers_coatings",
  "cleaners",
  "colour_enhancers",
  "resin_backing",
  // installation & accessories
  "anchors_fixings",
  "mesh_backing",
  "safety_gear",
  "racks_displays",
  "packing",
] as const;
export type SupplyCategory = (typeof SUPPLY_CATEGORIES)[number];

export const SUPPLY_CATEGORY_GROUP: Record<SupplyCategory, SupplyGroup> = {
  blades_discs: "tools_abrasives",
  segments: "tools_abrasives",
  wire_saw: "tools_abrasives",
  router_bits: "tools_abrasives",
  abrasives_pads: "tools_abrasives",
  drill_bits: "tools_abrasives",
  hand_tools: "tools_abrasives",
  sandblasting: "tools_abrasives",
  adhesives_epoxy: "adhesives_chemicals",
  sealers_coatings: "adhesives_chemicals",
  cleaners: "adhesives_chemicals",
  colour_enhancers: "adhesives_chemicals",
  resin_backing: "adhesives_chemicals",
  anchors_fixings: "installation_accessories",
  mesh_backing: "installation_accessories",
  safety_gear: "installation_accessories",
  racks_displays: "installation_accessories",
  packing: "installation_accessories",
};

export const SUPPLY_CATEGORY_LABELS: Record<SupplyCategory, string> = {
  blades_discs: "Saw blades & cutting discs",
  segments: "Diamond segments",
  wire_saw: "Wire saw rope & beads",
  router_bits: "Router & profiling bits",
  abrasives_pads: "Polishing pads & abrasives",
  drill_bits: "Drill bits & core bits",
  hand_tools: "Carving & hand tools",
  sandblasting: "Sandblasting media",
  adhesives_epoxy: "Adhesives & epoxy",
  sealers_coatings: "Sealers & anti-slip",
  cleaners: "Cleaners & polishes",
  colour_enhancers: "Colour enhancers & impregnators",
  resin_backing: "Resin & mesh-backing chemicals",
  anchors_fixings: "Anchors & fixings",
  mesh_backing: "Fibreglass mesh",
  safety_gear: "Safety equipment",
  racks_displays: "Racks & displays",
  packing: "Packing material",
};

/** Singular, for titles and cards. */
export const SUPPLY_CATEGORY_SINGULAR: Record<SupplyCategory, string> = {
  blades_discs: "Saw blade / disc",
  segments: "Diamond segment",
  wire_saw: "Wire saw rope / beads",
  router_bits: "Router / profiling bit",
  abrasives_pads: "Polishing pad / abrasive",
  drill_bits: "Drill / core bit",
  hand_tools: "Hand tool",
  sandblasting: "Sandblasting media",
  adhesives_epoxy: "Adhesive / epoxy",
  sealers_coatings: "Sealer",
  cleaners: "Cleaner / polish",
  colour_enhancers: "Colour enhancer",
  resin_backing: "Resin / backing chemical",
  anchors_fixings: "Anchor / fixing",
  mesh_backing: "Fibreglass mesh",
  safety_gear: "Safety equipment",
  racks_displays: "Rack / display",
  packing: "Packing material",
};

/** URL slug per category (/supplies/<slug>) — equal to the catalogue node's slug (tested). */
export const SUPPLY_CATEGORY_SLUGS: Record<SupplyCategory, string> = {
  blades_discs: "saw-blades-discs",
  segments: "diamond-segments",
  wire_saw: "wire-saw-beads",
  router_bits: "router-bits-profiling",
  abrasives_pads: "polishing-abrasives",
  drill_bits: "drill-bits",
  hand_tools: "carving-hand-tools",
  sandblasting: "sandblasting",
  adhesives_epoxy: "adhesives-epoxy",
  sealers_coatings: "sealers-coatings",
  cleaners: "stone-cleaners",
  colour_enhancers: "colour-enhancers",
  resin_backing: "resin-backing-chemicals",
  anchors_fixings: "anchors-fixings",
  mesh_backing: "mesh-backing",
  safety_gear: "safety-equipment",
  racks_displays: "racks-displays",
  packing: "packing",
};

export const isSupplyCategory = (v: unknown): v is SupplyCategory =>
  typeof v === "string" && (SUPPLY_CATEGORIES as readonly string[]).includes(v);
export const isSupplyGroup = (v: unknown): v is SupplyGroup =>
  typeof v === "string" && (SUPPLY_GROUPS as readonly string[]).includes(v);
export const supplyCategoriesIn = (group: SupplyGroup): SupplyCategory[] =>
  SUPPLY_CATEGORIES.filter((c) => SUPPLY_CATEGORY_GROUP[c] === group);

export const supplyCategoryFromSlug = (slug: string): SupplyCategory | null =>
  (Object.entries(SUPPLY_CATEGORY_SLUGS).find(([, s]) => s === slug)?.[0] as SupplyCategory | undefined) ?? null;
export const supplyGroupFromSlug = (slug: string): SupplyGroup | null =>
  (Object.entries(SUPPLY_GROUP_SLUGS).find(([, s]) => s === slug)?.[0] as SupplyGroup | undefined) ?? null;
/** /supplies/<slug> → a group page or a category page (or neither). */
export const supplySlugTarget = (slug: string): { group: SupplyGroup } | { category: SupplyCategory } | null => {
  const g = supplyGroupFromSlug(slug);
  if (g) return { group: g };
  const c = supplyCategoryFromSlug(slug);
  return c ? { category: c } : null;
};

/* ---------------- price, stock, MOQ ---------------- */

export const SUPPLY_PRICE_UNITS = ["per_piece", "per_pack", "per_set", "per_box", "per_kg", "per_litre", "per_metre"] as const;
export type SupplyPriceUnit = (typeof SUPPLY_PRICE_UNITS)[number];
export const SUPPLY_PRICE_UNIT_LABELS: Record<SupplyPriceUnit, string> = {
  per_piece: "per piece",
  per_pack: "per pack",
  per_set: "per set",
  per_box: "per box",
  per_kg: "per kg",
  per_litre: "per litre",
  per_metre: "per metre",
};
/** The unit word for quantities ("10 pieces", "5 litres"). */
const UNIT_WORDS: Record<SupplyPriceUnit, [string, string]> = {
  per_piece: ["piece", "pieces"],
  per_pack: ["pack", "packs"],
  per_set: ["set", "sets"],
  per_box: ["box", "boxes"],
  per_kg: ["kg", "kg"],
  per_litre: ["litre", "litres"],
  per_metre: ["metre", "metres"],
};
export const supplyUnitWord = (unit: string | null | undefined, n = 1): string => {
  const w = UNIT_WORDS[(unit as SupplyPriceUnit) ?? "per_piece"] ?? UNIT_WORDS.per_piece;
  return n === 1 ? w[0] : w[1];
};

export const SUPPLY_CURRENCIES = ["PKR", "USD"] as const;
export type SupplyCurrency = (typeof SUPPLY_CURRENCIES)[number];
/** The listing currency: the seller profile's, always PKR for a Pakistani seller. */
export const supplyCurrencyFor = (country: string | null | undefined, profileCurrency: string | null | undefined): SupplyCurrency =>
  (country ?? "PK").toUpperCase() === "PK" ? "PKR" : profileCurrency === "PKR" ? "PKR" : "USD";

export const SUPPLY_STOCK_STATUSES = ["in_stock", "on_order"] as const;
export type SupplyStockStatus = (typeof SUPPLY_STOCK_STATUSES)[number];
export const SUPPLY_STOCK_LABELS: Record<SupplyStockStatus, string> = {
  in_stock: "In stock",
  on_order: "On order",
};

/** Supplies are sold new only — there is no condition field. */
export const SUPPLY_CONDITION_LABEL = "New";

const money = (amount: number, currency: string | null | undefined) =>
  `${currency === "USD" ? "US$" : "Rs"} ${Math.round(amount).toLocaleString("en-US")}`;

/** "Rs 4,500 / piece", "US$ 12 / litre", "Price on inquiry". */
export const formatSupplyPrice = (s: {
  priceAmount?: number | null;
  currency?: string | null;
  priceUnit?: string | null;
  priceOnRequest?: boolean | null;
}): string => {
  if (s.priceOnRequest || s.priceAmount == null || s.priceAmount <= 0) return "Price on inquiry";
  return `${money(s.priceAmount, s.currency)} / ${supplyUnitWord(s.priceUnit)}`;
};

/** "Min. order 10 pieces" or null. */
export const supplyMoqLabel = (moq: number | null | undefined, unit: string | null | undefined): string | null =>
  moq && moq > 1 ? `Min. order ${moq.toLocaleString("en-US")} ${supplyUnitWord(unit, moq)}` : null;

/* ---------------- specs (key / value rows) ---------------- */

export interface SupplySpec {
  key: string;
  value: string;
}

export const SUPPLY_LIMITS = {
  titleMax: 120,
  brandMax: 60,
  modelMax: 60,
  descriptionMax: 2000,
  cityMax: 80,
  maxSpecs: 12,
  specKeyMax: 40,
  specValueMax: 120,
  maxPhotos: 8,
  minPhotos: 1,
  maxVideos: 1,
  maxMoq: 1_000_000,
  maxPrice: 1_000_000_000,
  maxVideoSeconds: SUPPLIES_VIDEO_MAX_SECONDS,
  maxVideoBytes: SUPPLIES_VIDEO_MAX_BYTES,
} as const;

const clean = (s: unknown) => (typeof s === "string" ? s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() : "");

/**
 * Spec rows from a request body: trims, strips tags, drops empty rows and
 * duplicate keys (first wins). Throws a message string on a bad shape.
 */
export const normalizeSupplySpecs = (raw: unknown): SupplySpec[] => {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new Error("specs must be a list of { key, value } rows");
  const out: SupplySpec[] = [];
  const seen = new Set<string>();
  for (const row of raw) {
    const key = clean((row as any)?.key);
    const value = clean((row as any)?.value);
    if (!key && !value) continue;
    if (!key || !value) throw new Error("Every spec row needs both a name and a value");
    if (key.length > SUPPLY_LIMITS.specKeyMax) throw new Error(`Spec names are at most ${SUPPLY_LIMITS.specKeyMax} characters`);
    if (value.length > SUPPLY_LIMITS.specValueMax) throw new Error(`Spec values are at most ${SUPPLY_LIMITS.specValueMax} characters`);
    const k = key.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ key, value });
  }
  if (out.length > SUPPLY_LIMITS.maxSpecs) throw new Error(`At most ${SUPPLY_LIMITS.maxSpecs} spec rows`);
  return out;
};

/** Spec placeholders per group for the seller form (hints only). */
export const SUPPLY_SPEC_HINTS: Record<SupplyGroup, readonly string[]> = {
  tools_abrasives: ["Diameter", "Bore", "Grit", "Segment height", "For machine"],
  adhesives_chemicals: ["Pack size", "Colour", "Coverage", "Curing time", "Shelf life"],
  installation_accessories: ["Material", "Size", "Load rating", "Pack quantity"],
};

/* ---------------- inquiries (leads only — no order model yet) ---------------- */

export const SUPPLY_INQUIRY_STATUSES = ["new", "contacted", "quoted", "won", "lost"] as const;
export type SupplyInquiryStatus = (typeof SUPPLY_INQUIRY_STATUSES)[number];
export const SUPPLY_INQUIRY_STATUS_LABELS: Record<SupplyInquiryStatus, string> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quoted",
  won: "Won",
  lost: "Lost",
};
export const supplyInquiryOpen = (s: string): boolean => s === "new" || s === "contacted" || s === "quoted";

/* ---------------- paths ---------------- */

const slugify = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 60)
    .replace(/-+$/, "");

/** Base city of a free-text `City(Area)` value. */
const baseCity = (city: string | null | undefined) => String(city ?? "").split("(")[0].trim();

/** The place word in the URL: the city, else the seller's country code. */
export const supplyPlace = (s: { city?: string | null; sellerCountry?: string | null }): string =>
  baseCity(s.city) || String(s.sellerCountry ?? "").toLowerCase();

/** /supplies/<title>-<city|country>-<id> — the id tail resolves; stale slugs 301 on the buyer site. */
export const publicSupplyPath = (s: { id: string; title: string; city?: string | null; sellerCountry?: string | null }): string => {
  const words = slugify(`${s.title} ${supplyPlace(s)}`);
  return `/supplies/${words ? `${words}-` : ""}${s.id}`;
};
export const supplyIdFromParam = (param: string): string | null => {
  const m = /([a-f0-9]{24})$/.exec(String(param ?? ""));
  return m ? m[1] : null;
};

/** "Made in Italy" — the country is shown for supplies. */
export const madeInLabel = (madeIn: string | null | undefined, countryName?: (code: string) => string): string | null =>
  madeIn ? `Made in ${countryName ? countryName(madeIn.toUpperCase()) : madeIn.toUpperCase()}` : null;
