/* eslint-disable */
// @generated — synced from the web repo (pakages/furniture-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Furniture & Decor — shared constants for the API and the three UIs.
 * Ready-made stone pieces sold per piece through the managed order pipeline.
 */
import { STONE_FINISHES } from "../listing-schema";
import { FURNITURE_VIDEO_MAX_BYTES, FURNITURE_VIDEO_MAX_SECONDS } from "../media-limits";

export const FURNITURE_CATEGORIES = [
  "dining_table",
  "centre_table",
  "side_table",
  "console",
  "vanity_top",
  "sink_basin",
  "fountain",
  "planter",
  "vase",
  "lamp",
  "coaster_tray",
  "wall_art_mosaic",
  "mandir_prayer",
  "gift",
  // Chunk 6a (category catalogue) — additive
  "sculpture",
  "bench",
  "bathtub_shower",
  "bath_accessory",
  "kitchen_accessory",
  "garden_ornament",
  "other",
] as const;
export type FurnitureCategory = (typeof FURNITURE_CATEGORIES)[number];

export const FURNITURE_CATEGORY_LABELS: Record<FurnitureCategory, string> = {
  dining_table: "Dining tables",
  centre_table: "Centre tables",
  side_table: "Side tables",
  console: "Console tables",
  vanity_top: "Vanity tops with basin",
  sink_basin: "Sinks & basins",
  fountain: "Fountains",
  planter: "Planters",
  vase: "Vases",
  lamp: "Lamps",
  coaster_tray: "Coasters & trays",
  wall_art_mosaic: "Wall art & mosaic panels",
  mandir_prayer: "Mandir & prayer items",
  gift: "Gift items",
  sculpture: "Sculptures & busts",
  bench: "Benches & seating",
  bathtub_shower: "Bathtubs & shower trays",
  bath_accessory: "Bath accessories",
  kitchen_accessory: "Kitchen accessories",
  garden_ornament: "Garden ornaments & bird baths",
  other: "Other decor",
};

/** Singular, for titles and cards: "Dining table". */
export const FURNITURE_CATEGORY_SINGULAR: Record<FurnitureCategory, string> = {
  dining_table: "Dining table",
  centre_table: "Centre table",
  side_table: "Side table",
  console: "Console table",
  vanity_top: "Vanity top",
  sink_basin: "Sink / basin",
  fountain: "Fountain",
  planter: "Planter",
  vase: "Vase",
  lamp: "Lamp",
  coaster_tray: "Coaster / tray",
  wall_art_mosaic: "Wall art / mosaic",
  mandir_prayer: "Mandir / prayer item",
  gift: "Gift item",
  sculpture: "Sculpture",
  bench: "Bench",
  bathtub_shower: "Bathtub / shower tray",
  bath_accessory: "Bath accessory",
  kitchen_accessory: "Kitchen accessory",
  garden_ornament: "Garden ornament",
  other: "Decor piece",
};

/** URL slug per category (/furniture/<slug>). */
export const FURNITURE_CATEGORY_SLUGS: Record<FurnitureCategory, string> = {
  dining_table: "dining-tables",
  centre_table: "centre-tables",
  side_table: "side-tables",
  console: "console-tables",
  vanity_top: "vanity-tops",
  sink_basin: "sinks-basins",
  fountain: "fountains",
  planter: "planters",
  vase: "vases",
  lamp: "lamps",
  coaster_tray: "coasters-trays",
  wall_art_mosaic: "wall-art-mosaic",
  mandir_prayer: "mandir-prayer",
  gift: "gifts",
  sculpture: "sculptures",
  bench: "benches",
  bathtub_shower: "bathtubs-shower-trays",
  bath_accessory: "bath-accessories",
  kitchen_accessory: "kitchen-accessories",
  garden_ornament: "garden-ornaments",
  other: "decor",
};
export const furnitureCategoryFromSlug = (slug: string): FurnitureCategory | null =>
  (Object.entries(FURNITURE_CATEGORY_SLUGS).find(([, s]) => s === slug)?.[0] as FurnitureCategory | undefined) ?? null;

export const FURNITURE_FINISHES = STONE_FINISHES;
export const FURNITURE_FINISH_LABELS: Record<(typeof STONE_FINISHES)[number], string> = {
  polished: "Polished",
  unpolished: "Unpolished",
  honed: "Honed",
  brushed: "Brushed",
  raw: "Raw",
};

export const FURNITURE_ORIGIN_TYPES = ["local", "imported"] as const;
/** Copy rule: an imported piece says "Imported" only — never the country. */
export const FURNITURE_ORIGIN_LABELS: Record<(typeof FURNITURE_ORIGIN_TYPES)[number], string> = {
  local: "Made in Pakistan",
  imported: "Imported",
};

export const FURNITURE_PRICE_TYPES = ["fixed", "negotiable", "on_request"] as const;

export const FURNITURE_LIMITS = {
  titleMax: 120,
  stoneUsedMax: 80,
  colourMax: 40,
  descriptionMax: 2000,
  maxPhotos: 8,
  maxVideos: 1,
  maxLeadTimeDays: 365,
  maxQuantity: 10000,
  maxDimensionCm: 2000,
  maxWeightKg: 20000,
  maxVideoSeconds: FURNITURE_VIDEO_MAX_SECONDS,
  maxVideoBytes: FURNITURE_VIDEO_MAX_BYTES,
} as const;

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

/** /furniture/<title>-<city>-<id> — id tail resolves; stale slugs 301 on the buyer site. */
export const publicFurniturePath = (f: { id: string; title: string; city: string }): string => {
  const words = slugify(`${f.title} ${f.city.split("(")[0].trim()}`);
  return `/furniture/${words ? `${words}-` : ""}${f.id}`;
};
export const furnitureIdFromParam = (param: string): string | null => {
  const m = /([a-f0-9]{24})$/.exec(param);
  return m ? m[1] : null;
};

export const furniturePriceLabel = (f: { priceType: string; priceAmount: number | null }): string => {
  if (f.priceType === "on_request" || f.priceAmount == null) return "Price on inquiry";
  const base = `Rs ${Math.round(f.priceAmount).toLocaleString("en-US")} per piece`;
  return f.priceType === "negotiable" ? `${base} (negotiable)` : base;
};

export const furnitureDims = (f: { lengthCm?: number | null; widthCm?: number | null; heightCm?: number | null }): string | null => {
  const parts = [f.lengthCm, f.widthCm, f.heightCm];
  if (parts.every((p) => p == null)) return null;
  return `${parts.map((p) => (p == null ? "—" : p)).join(" × ")} cm`;
};

export const furnitureAvailability = (f: { quantity: number; madeToOrder: boolean; leadTimeDays?: number | null; isSample?: boolean }): string => {
  const stock = f.quantity > 0 ? `${f.quantity} in stock` : "Out of stock";
  if (f.madeToOrder) {
    const lead = f.leadTimeDays ? `made to order · ${f.leadTimeDays}-day lead time` : "made to order";
    return f.isSample ? `Showpiece · ${lead}` : f.quantity > 0 ? `${stock} · ${lead}` : lead.charAt(0).toUpperCase() + lead.slice(1);
  }
  return stock;
};
