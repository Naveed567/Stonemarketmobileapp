/* eslint-disable */
// @generated — synced from the web repo (pakages/furniture-schema/form-rules.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Furniture & decor listing form — which fields a CATEGORY shows, which it
 * requires and what they are called, plus the wizard step of every field.
 * Read by the seller form and its admin port (keep them equal). Pure; tested
 * in `form-rules.test.ts`. The API keeps its own (looser) rules, so rows made
 * by older clients stay editable: a hidden field is simply not sent.
 */
import type { FurnitureCategory } from "./index";

export type Need = "required" | "optional" | "hidden";

export interface FurnitureFormRule {
  /** Length / width / height block. */
  dims: Need;
  dimLabels: { length: string; width: string; height: string };
  weight: Need;
  /** What one unit is — "Rs per piece / set / panel", "Pieces / sets in stock". */
  unit: "piece" | "set" | "panel";
  /** Most of these are made for the buyer — tick "made to order" on a new listing. */
  madeToOrderDefault: boolean;
  titleExample: string;
  descriptionHint: string;
}

const LWH = { length: "Length", width: "Width", height: "Height" };
const ROUND = { length: "Width / diameter", width: "Depth", height: "Height" };

const TABLE = (titleExample: string, descriptionHint: string): FurnitureFormRule => ({
  dims: "required",
  dimLabels: LWH,
  weight: "optional",
  unit: "piece",
  madeToOrderDefault: false,
  titleExample,
  descriptionHint,
});

const DECOR = (titleExample: string, descriptionHint: string, unit: FurnitureFormRule["unit"] = "piece"): FurnitureFormRule => ({
  dims: "optional",
  dimLabels: ROUND,
  weight: "hidden",
  unit,
  madeToOrderDefault: false,
  titleExample,
  descriptionHint,
});

const OUTDOOR = (titleExample: string, descriptionHint: string): FurnitureFormRule => ({
  dims: "optional",
  dimLabels: LWH,
  weight: "optional",
  unit: "piece",
  madeToOrderDefault: false,
  titleExample,
  descriptionHint,
});

export const FURNITURE_FORM_RULES: Record<FurnitureCategory, FurnitureFormRule> = {
  dining_table: TABLE("e.g. Onyx dining table, 6-seater, 6 × 3 ft", "Top only or with base, seats how many, base material, edge profile, delivery and fitting."),
  centre_table: TABLE("e.g. Onyx centre table, 4 ft round", "Base material, edge profile, what is included, delivery from your workshop."),
  side_table: TABLE("e.g. Marble side table, pair", "Single or pair, base material, edge profile."),
  console: TABLE("e.g. Travertine console table, 5 ft", "Base material, edge profile, wall fixing included or not."),
  bench: TABLE("e.g. Granite garden bench, 5 ft", "Indoor or outdoor, legs / base, sealing done or not."),
  vanity_top: {
    dims: "required",
    dimLabels: { length: "Length", width: "Depth", height: "Thickness" },
    weight: "optional",
    unit: "piece",
    madeToOrderDefault: true,
    titleExample: "e.g. Carrara vanity top with basin, 4 ft",
    descriptionHint: "Basin type (under-mount / vessel), tap hole, back splash, made to the buyer's size or not.",
  },
  sink_basin: {
    dims: "required",
    dimLabels: { length: "Length", width: "Width", height: "Depth" },
    weight: "optional",
    unit: "piece",
    madeToOrderDefault: true,
    titleExample: "e.g. Black marble vessel basin, round 16 in",
    descriptionHint: "Vessel or under-mount, drain size, overflow, outside / inside finish.",
  },
  bathtub_shower: {
    dims: "required",
    dimLabels: LWH,
    weight: "optional",
    unit: "piece",
    madeToOrderDefault: true,
    titleExample: "e.g. Solid marble bathtub, 5.5 ft",
    descriptionHint: "Free-standing or built-in, drain position, delivery and installation.",
  },
  fountain: OUTDOOR("e.g. Three-tier marble fountain, 5 ft", "Pump included or not, indoor / outdoor, tiers, delivery and fitting."),
  planter: OUTDOOR("e.g. Granite planter pair, 2 ft", "Drain hole, indoor / outdoor, single or pair."),
  garden_ornament: OUTDOOR("e.g. Sandstone garden lantern, 3 ft", "Indoor / outdoor, base included, sealing."),
  sculpture: OUTDOOR("e.g. Hand-carved marble horse sculpture, 2 ft", "Subject, hand or machine carved, base included, made to order or one-off."),
  vase: DECOR("e.g. Onyx vase, 12 in", "Size, polish inside or not, single or pair."),
  lamp: DECOR("e.g. Onyx table lamp with shade", "Light fitting and wiring included, bulb type, shade."),
  coaster_tray: DECOR("e.g. Marble coaster set of 6", "Pieces in the set, felt / cork backing, gift box.", "set"),
  bath_accessory: DECOR("e.g. Marble soap dish and tumbler set", "Pieces in the set, finish, wall or counter.", "set"),
  kitchen_accessory: DECOR("e.g. Marble chopping board, 16 × 10 in", "Size, food-safe sealing, feet / handles."),
  mandir_prayer: DECOR("e.g. Marble mandir, 2 ft", "Carving, lighting, size options, made to order or ready."),
  gift: DECOR("e.g. Onyx pen stand, gift boxed", "What is included, gift box, name engraving."),
  wall_art_mosaic: {
    dims: "required",
    dimLabels: { length: "Width", width: "Thickness", height: "Height" },
    weight: "optional",
    unit: "panel",
    madeToOrderDefault: true,
    titleExample: "e.g. Marble mosaic wall panel, 4 × 3 ft",
    descriptionHint: "Design, stones used, mesh-backed or loose, fixing method.",
  },
  other: {
    dims: "optional",
    dimLabels: LWH,
    weight: "optional",
    unit: "piece",
    madeToOrderDefault: false,
    titleExample: "e.g. Marble chess board with pieces",
    descriptionHint: "What it is, what is included, size options, delivery.",
  },
};

export const furnitureFormRule = (category: string | null | undefined): FurnitureFormRule =>
  FURNITURE_FORM_RULES[(category as FurnitureCategory) ?? "other"] ?? FURNITURE_FORM_RULES.other;

/** Wizard steps of the furniture form (keys = LISTING_STEPS). */
export const FURNITURE_STEP_LABELS = {
  product: "Piece",
  details: "Details",
  price: "Price & stock",
  media: "Video & photos",
  review: "Review",
} as const;

export const FURNITURE_STEP_HINTS = {
  product: "What the piece is — the next steps ask only what fits it.",
  details: "Size, finish and a short description buyers read.",
  price: "Price per unit, stock or made to order, and the city.",
  media: "A video is required. Up to 8 photos.",
  review: "Check everything, then submit for review.",
} as const;

export const FURNITURE_FIELD_STEP: Record<string, keyof typeof FURNITURE_STEP_LABELS> = {
  category: "product",
  title: "product",
  stoneUsed: "product",
  colour: "product",
  originType: "product",
  finish: "details",
  lengthCm: "details",
  widthCm: "details",
  heightCm: "details",
  weightKg: "details",
  description: "details",
  priceType: "price",
  priceAmount: "price",
  quantity: "price",
  madeToOrder: "price",
  leadTimeDays: "price",
  isSample: "price",
  city: "price",
  video: "media",
  photos: "media",
};

/** Field-level problems for the values a form holds (strings as typed). Empty = OK. */
export const furnitureFormProblems = (v: {
  category: string;
  title: string;
  stoneUsed: string;
  city: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  priceType: string;
  priceAmount: string;
  quantity: string;
  madeToOrder: boolean;
  isSample: boolean;
  leadTimeDays: string;
}): Record<string, string> => {
  const r = furnitureFormRule(v.category);
  const out: Record<string, string> = {};
  if (!v.title.trim()) out.title = "Give the piece a title.";
  if (!v.stoneUsed.trim()) out.stoneUsed = "Which stone is it made of?";
  if (r.dims === "required") {
    if (!v.lengthCm.trim()) out.lengthCm = `${r.dimLabels.length} is needed for this kind of piece.`;
    if (!v.widthCm.trim()) out.widthCm = `${r.dimLabels.width} is needed for this kind of piece.`;
    if (!v.heightCm.trim()) out.heightCm = `${r.dimLabels.height} is needed for this kind of piece.`;
  }
  if (v.priceType !== "on_request" && !v.priceAmount.trim()) out.priceAmount = `Enter the price per ${r.unit}, or choose price on inquiry.`;
  if (!v.madeToOrder && !v.isSample && !(Number(v.quantity) >= 1)) out.quantity = `${r.unit === "set" ? "Sets" : r.unit === "panel" ? "Panels" : "Pieces"} in stock must be at least 1, or mark it made to order.`;
  if (v.madeToOrder && !v.leadTimeDays.trim()) out.leadTimeDays = "How many days to make it?";
  if (!v.city.trim()) out.city = "Which city is the piece in?";
  return out;
};
