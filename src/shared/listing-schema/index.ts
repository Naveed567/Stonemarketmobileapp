/* eslint-disable */
// @generated — synced from the web repo (pakages/listing-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

import { STONE_VIDEO_MAX_BYTES, STONE_VIDEO_MAX_SECONDS } from "../media-limits";
import { isStoneColour } from "../stone-schema";
/**
 * Canonical listing schema constants shared by the seller-ui form, the
 * admin-ui concierge forms, and (conceptually) the API validators.
 * One source of truth so the forms can never diverge.
 */

export const STONE_CATEGORIES = [
  "marble",
  "granite",
  "onyx",
  "travertine",
  "sandstone",
  "limestone",
  "gemstone",
  "ceramic",
  "porcelain",
  "other",
  // Chunk 6a (category catalogue) — additive. Natural:
  "quartzite",
  "slate",
  "soapstone",
  "basalt",
  // Engineered / artificial (materialKind "engineered", derived — no Listing field):
  "quartz",
  "sintered_stone",
  "terrazzo",
  "artificial_stone",
] as const;
export type StoneCategory = (typeof STONE_CATEGORIES)[number];
/** URL form of a category: hyphens (`sintered_stone` → `sintered-stone`); one-word keys unchanged. */
export const stoneCategorySlug = (c: string): string => c.replace(/_/g, "-");
/** Category for a URL segment (hyphen form; the raw key is accepted too); null when it is not one. */
export const stoneCategoryFromSlug = (s: string): StoneCategory | null => {
  const key = s.replace(/-/g, "_");
  return (STONE_CATEGORIES as readonly string[]).includes(key) ? (key as StoneCategory) : null;
};

/** Human label per category (forms, admin lists, catalogue). */
export const STONE_CATEGORY_LABELS: Record<StoneCategory, string> = {
  marble: "Marble",
  granite: "Granite",
  onyx: "Onyx",
  travertine: "Travertine",
  sandstone: "Sandstone",
  limestone: "Limestone",
  gemstone: "Gemstone / semi-precious",
  ceramic: "Ceramic",
  porcelain: "Porcelain",
  other: "Other",
  quartzite: "Quartzite",
  slate: "Slate",
  soapstone: "Soapstone",
  basalt: "Basalt",
  quartz: "Quartz (engineered)",
  sintered_stone: "Sintered stone",
  terrazzo: "Terrazzo",
  artificial_stone: "Artificial / cultured stone",
};

/** Natural (quarried) vs engineered (made) — DERIVED from the category, never stored. "other" is neither. */
export const NATURAL_STONE_CATEGORIES = [
  "marble", "granite", "onyx", "travertine", "sandstone", "limestone", "gemstone",
  "quartzite", "slate", "soapstone", "basalt",
] as const satisfies readonly StoneCategory[];
export const ENGINEERED_STONE_CATEGORIES = [
  "quartz", "sintered_stone", "terrazzo", "porcelain", "ceramic", "artificial_stone",
] as const satisfies readonly StoneCategory[];
export type MaterialKind = "natural" | "engineered";
export const materialKindOf = (category: string | null | undefined): MaterialKind | null =>
  (NATURAL_STONE_CATEGORIES as readonly string[]).includes(category ?? "") ? "natural"
  : (ENGINEERED_STONE_CATEGORIES as readonly string[]).includes(category ?? "") ? "engineered"
  : null;

/** The buyer header's "All categories" menu keeps the pre-catalogue list until
 *  chunk 7 renders the catalogue (with live counts) there. */
export const STONE_MENU_CATEGORIES = [
  "marble", "granite", "onyx", "travertine", "sandstone", "limestone", "gemstone", "ceramic", "porcelain",
] as const satisfies readonly StoneCategory[];

export const STONE_FORMS = ["slab", "tile", "block", "finished_piece"] as const;

export const STONE_FINISHES = [
  "polished",
  "unpolished",
  "honed",
  "brushed",
  "raw",
] as const;

/**
 * City values may carry an area suffix — "Rawalpindi(Westridge)",
 * "Islamabad(I9)". Stored as-is; every grouping surface (filters, the
 * cities dropdown, landing-page combos, sitemap) groups by the BASE city
 * via this ONE helper. "Rawalpindi(Westridge)" → "Rawalpindi".
 */
export const baseCity = (city: string): string => city.split("(")[0].trim();

export const ORIGIN_TYPES = ["local", "imported"] as const;

/** Common import sources — free text stays allowed via the forms' datalists. */
export const IMPORT_COUNTRIES = [
  "Italy",
  "Turkey",
  "India",
  "China",
  "Brazil",
  "Spain",
  "Egypt",
  "Iran",
  "Oman",
] as const;

/** ISO 3166-1 alpha-2 for Product schema countryOfOrigin. */
export const COUNTRY_ISO: Record<string, string> = {
  italy: "IT",
  turkey: "TR",
  india: "IN",
  china: "CN",
  brazil: "BR",
  spain: "ES",
  egypt: "EG",
  iran: "IR",
  oman: "OM",
  ukraine: "UA",
  "south africa": "ZA",
};

/** Pakistani quarry regions — suggestions only, free text stays allowed. */
export const QUARRY_REGIONS = [
  "Ziarat",
  "Swat",
  "Chitral",
  "Buner",
  "Mardan",
  "Hunza",
  "Dir",
  "Loralai",
] as const;

export const APPLICATIONS = [
  "flooring",
  "kitchen_countertop",
  "stairs",
  "wall_cladding",
  "vanity",
  "bathroom",
  "exterior",
  "skirting",
  "table_top",
  "commercial",
] as const;

export const APPLICATION_LABELS: Record<(typeof APPLICATIONS)[number], string> = {
  flooring: "Flooring",
  kitchen_countertop: "Kitchen countertop",
  stairs: "Stairs",
  wall_cladding: "Wall cladding",
  vanity: "Vanity",
  bathroom: "Bathroom",
  exterior: "Exterior",
  skirting: "Skirting",
  table_top: "Table top",
  commercial: "Commercial",
};

/** Pre-ticked chips per category — a glance-and-move-on default, never forced. */
export const APPLICATION_SUGGESTIONS: Record<string, readonly (typeof APPLICATIONS)[number][]> = {
  marble: ["flooring", "stairs", "wall_cladding"],
  granite: ["kitchen_countertop", "stairs", "flooring"],
  onyx: ["wall_cladding", "table_top"],
  travertine: ["flooring", "exterior", "wall_cladding"],
  ceramic: ["flooring", "bathroom"],
  porcelain: ["flooring", "bathroom"],
  quartz: ["kitchen_countertop", "vanity"],
  sintered_stone: ["kitchen_countertop", "wall_cladding"],
  slate: ["exterior", "wall_cladding"],
  quartzite: ["kitchen_countertop", "wall_cladding"],
  terrazzo: ["flooring"],
};

export const PRICE_UNITS = ["per_sqft", "per_ton", "per_piece"] as const;
export const PRICE_TYPES = ["fixed", "negotiable", "on_request"] as const;

export const PRICE_UNIT_LABELS: Record<(typeof PRICE_UNITS)[number], string> = {
  per_sqft: "per sq ft",
  per_ton: "per ton",
  per_piece: "per piece",
};

export const MEDIA_LIMITS = {
  maxVideos: 1,
  maxPhotos: 6,
  maxVideoSeconds: STONE_VIDEO_MAX_SECONDS, // 2 minutes — see pakages/media-limits
  maxVideoBytes: STONE_VIDEO_MAX_BYTES, // 500 MB — see pakages/media-limits
  videoMimeTypes: ["video/mp4", "video/quicktime"],
  photoMimeTypes: ["image/jpeg", "image/png", "image/webp"],
} as const;

export const FIELD_LIMITS = {
  title: 120,
  description: 2000,
  stoneName: 80,
  brand: 80,
  originCity: 60,
  city: 60,
  sizeDescription: 200,
  availableQuantity: 200,
  thicknessMmMax: 5000,
} as const;

/** Brand applies to manufactured tiles, not quarried stone: show the field
 *  only for these categories or when the form is "tile". */
export const BRANDED_CATEGORIES = ["ceramic", "porcelain", "quartz", "sintered_stone"] as const;
export const showBrandField = (category: string, form: string): boolean =>
  (BRANDED_CATEGORIES as readonly string[]).includes(category) ||
  form === "tile";

/** Field-capture defaults: values a draft gets when the admin films first and
 *  fills details later. Every one of them is reviewed before publish. */
export const FIELD_CAPTURE_DEFAULTS = {
  form: "slab",
  finish: "polished",
} as const;

// ---------- Public listing URL (seller + admin portals) ----------
// Mirrors listingPath() in apps/user-ui/src/utils/seo.ts — the buyer site is
// the source of truth and must not change; a stale or mistyped slug 301s to
// the canonical one there. Checked equal in public-listing-path.test.ts.
const slugifyPath = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 60)
    .replace(/-+$/, "");

/** Port of the buyer site's listingDisplayName (apps/user-ui/src/utils/seo.ts) — only the slug words matter here. */
const PATH_FORM_TYPES = ["slab", "tile", "block", "finished_piece"];
const listingDisplayName = (l: { stoneName: string; stoneCategory: string; productType?: string | null; form?: string | null }): string => {
  const name = l.stoneName.trim();
  const category = l.stoneCategory.replace(/_/g, " ");
  const categoryTitle = category.replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const type = productTypeOf(l);
  if (PATH_FORM_TYPES.includes(type)) {
    if (name.toLowerCase().endsWith(category.toLowerCase())) return name;
    return `${name} ${categoryTitle}`;
  }
  const withCategory = name.toLowerCase().includes(category.toLowerCase()) ? name : `${name} ${categoryTitle}`;
  const label = productTypeTitleWord(type);
  return withCategory.toLowerCase().includes(label.toLowerCase()) ? withCategory : `${withCategory} ${label}`;
};

export const publicListingPath = (l: { id: string; stoneName: string; stoneCategory: string; city: string; productType?: string | null; form?: string | null }): string => {
  const words = slugifyPath(`${listingDisplayName(l)} ${l.city}`);
  return `/listing/${words ? `${words}-` : ""}${l.id}`;
};

/* ───────────────────────── Product types (V1 listing form) ─────────────────────────
 * The stone listing is product-type-first: the type decides which fields the
 * form shows and which price units make sense. Additive — `form` and `finish`
 * stay on every listing (filled from the type via `formForProductType`), and
 * PRICE_UNITS / APPLICATIONS above stay the slab lists the older screens use.
 */

export const PRODUCT_TYPES = [
  "slab", "tile", "stairs", "kitchen_top", "vanity", "skirting", "cladding",
  "mosaic", "chips", "powder", "pebbles", "block", "finished_piece",
  // Chunk 6a (category catalogue) — additive: architectural, landscape and memorial pieces.
  "paver", "kerb", "coping", "column_balustrade", "roof_tile", "fireplace", "monument",
] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];
export const isProductType = (v: unknown): v is ProductType =>
  typeof v === "string" && (PRODUCT_TYPES as readonly string[]).includes(v);

/** Types a NEW stone listing can pick. Blocks have their own section and form
 *  (Blocks vertical); "block" stays valid only for the stone listings that already are one. */
export const NEW_LISTING_PRODUCT_TYPES = PRODUCT_TYPES.filter((t) => t !== "block");
export const productTypeChoices = (current?: string | null): ProductType[] =>
  current === "block" ? [...PRODUCT_TYPES] : NEW_LISTING_PRODUCT_TYPES;

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  slab: "Slab", tile: "Tile", stairs: "Stairs", kitchen_top: "Kitchen top", vanity: "Vanity",
  skirting: "Skirting", cladding: "Cladding", mosaic: "Mosaic", chips: "Chips", powder: "Powder",
  pebbles: "Pebbles", block: "Block", finished_piece: "Finished piece",
  paver: "Paver / cobble", kerb: "Kerbstone", coping: "Coping / pier cap", column_balustrade: "Column / balustrade",
  roof_tile: "Roof tile", fireplace: "Fireplace", monument: "Headstone / memorial",
};

/** The word a listing TITLE appends for a type ("Black Galaxy Granite Kerbstone").
 *  Falls back to PRODUCT_TYPE_LABELS — only the newer types with a "/" label need one. */
export const PRODUCT_TYPE_TITLE_WORDS: Partial<Record<ProductType, string>> = {
  paver: "Pavers", coping: "Coping", column_balustrade: "Balustrade", monument: "Headstone",
};
export const productTypeTitleWord = (t: ProductType): string => PRODUCT_TYPE_TITLE_WORDS[t] ?? PRODUCT_TYPE_LABELS[t];

/** Types priced as pieces / outdoor work — never counted in the per-sq-ft hub and
 *  rate-list ranges (those stay slab / tile prices). Mirrored by
 *  SQFT_RANGE_EXCLUDED_TYPES in pakages/stone-schema (checked equal in the test). */
export const OUTSIDE_SQFT_RANGE_TYPES = [
  "paver", "kerb", "coping", "column_balustrade", "roof_tile", "fireplace", "monument",
] as const satisfies readonly ProductType[];

/** Loose material sold by weight — no slab fields, own generic hubs, never in a slab hub. */
export const LOOSE_PRODUCT_TYPES = ["chips", "powder", "pebbles"] as const;
export const isLooseProduct = (t: string | null | undefined): boolean =>
  !!t && (LOOSE_PRODUCT_TYPES as readonly string[]).includes(t);

/** Old listings carry only `form`; this is the backfill + read-time mapping. */
export const productTypeFromForm = (form: string | null | undefined): ProductType =>
  form === "tile" ? "tile" : form === "block" ? "block" : form === "finished_piece" ? "finished_piece" : "slab";

/** `form` is kept on every listing for the older screens; the type decides it. */
export const formForProductType = (t: ProductType): (typeof STONE_FORMS)[number] =>
  t === "slab" ? "slab"
  : t === "tile" || t === "cladding" || t === "mosaic" ? "tile"
  : t === "block" ? "block"
  : "finished_piece";

/** A listing's product type, old rows included. */
export const productTypeOf = (l: { productType?: string | null; form?: string | null }): ProductType =>
  isProductType(l.productType) ? l.productType : productTypeFromForm(l.form);

export const ALL_PRICE_UNITS = [
  "per_sqft", "per_ton", "per_piece", "per_running_ft", "per_kg", "per_bag", "per_cft",
] as const;
export type AnyPriceUnit = (typeof ALL_PRICE_UNITS)[number];
export const ALL_PRICE_UNIT_LABELS: Record<AnyPriceUnit, string> = {
  ...PRICE_UNIT_LABELS,
  per_running_ft: "per running ft",
  per_kg: "per kg",
  per_bag: "per bag",
  per_cft: "per cft",
};

/** Buyer-facing unit: "sq ft", "bag (50 kg)", "running ft"… → "Rs 950 / bag (50 kg)". */
export const priceUnitText = (unit: string | null | undefined, bagWeightKg?: number | null): string => {
  if (unit === "per_bag") return bagWeightKg && bagWeightKg > 0 ? `bag (${bagWeightKg} kg)` : "bag";
  const map: Record<string, string> = {
    per_sqft: "sq ft", per_ton: "ton", per_piece: "piece", per_running_ft: "running ft", per_kg: "kg", per_cft: "cft",
  };
  return (unit && map[unit]) || "";
};

export const SIZE_RANGES_MM = ["0-2", "2-5", "5-8", "8-11", "11-16", "16-22", "22+"] as const;
export const BAG_WEIGHTS_KG = [50, 25] as const;
export const BAG_WEIGHT_MAX_KG = 100;
export const CHIP_SURFACES = ["polished", "unpolished"] as const;
export const CHIP_SURFACE_LABELS: Record<(typeof CHIP_SURFACES)[number], string> = {
  polished: "Polished", unpolished: "Unpolished",
};

/** Uses offered for chips / pebbles (the slab list above stays as it is). */
export const CHIP_USES = ["terrazzo", "flooring", "landscaping", "wash_basin"] as const;
export const ALL_APPLICATIONS = [...APPLICATIONS, "terrazzo", "landscaping", "wash_basin"] as const;
export const ALL_APPLICATION_LABELS: Record<(typeof ALL_APPLICATIONS)[number], string> = {
  ...APPLICATION_LABELS,
  terrazzo: "Terrazzo",
  landscaping: "Landscaping / Garden",
  wash_basin: "Wash basin area",
};

export type ProductFieldRules = {
  /** Price units offered, the first is the default. */
  units: readonly AnyPriceUnit[];
  /** Stone name is typed by the seller; when optional a generic name is used. */
  stoneName: "required" | "optional";
  colour: "required" | "optional";
  finish: boolean;
  thickness: boolean;
  size: boolean;
  /** Which suitable-for list the form shows. */
  uses: "stone" | "chips" | "none";
  /** Chips / pebbles only. */
  surface: boolean;
  sizeRanges: boolean;
};

const slabLike = (units: readonly AnyPriceUnit[], size: boolean): ProductFieldRules => ({
  units, stoneName: "required", colour: "required", finish: true, thickness: true, size,
  uses: "stone", surface: false, sizeRanges: false,
});
const loose = (units: readonly AnyPriceUnit[], powder = false): ProductFieldRules => ({
  units, stoneName: "optional", colour: powder ? "optional" : "required", finish: false, thickness: false,
  size: false, uses: powder ? "none" : "chips", surface: !powder, sizeRanges: !powder,
});

/** Architectural / landscape / memorial pieces: stone name + colour + finish, no "suitable for" list. */
const piece = (units: readonly AnyPriceUnit[], thickness: boolean): ProductFieldRules => ({
  units, stoneName: "required", colour: "required", finish: true, thickness, size: true,
  uses: "none", surface: false, sizeRanges: false,
});

/** The field matrix — ONE source for the seller form, the admin forms and the API. */
export const PRODUCT_RULES: Record<ProductType, ProductFieldRules> = {
  slab: slabLike(["per_sqft", "per_ton", "per_piece"], true),
  tile: slabLike(["per_sqft", "per_ton", "per_piece"], true),
  kitchen_top: slabLike(["per_sqft", "per_piece"], false),
  cladding: slabLike(["per_sqft", "per_piece"], false),
  mosaic: slabLike(["per_sqft", "per_piece"], false),
  stairs: slabLike(["per_running_ft", "per_sqft", "per_piece"], false),
  skirting: slabLike(["per_running_ft", "per_sqft", "per_piece"], false),
  vanity: slabLike(["per_piece", "per_sqft"], false),
  chips: loose(["per_bag", "per_kg", "per_ton"]),
  pebbles: loose(["per_kg", "per_bag", "per_ton"]),
  powder: loose(["per_bag", "per_kg", "per_ton"], true),
  block: slabLike(["per_ton", "per_cft", "per_sqft", "per_piece"], true),
  finished_piece: slabLike(["per_piece", "per_sqft", "per_ton"], true),
  paver: piece(["per_sqft", "per_piece", "per_ton"], true),
  kerb: piece(["per_running_ft", "per_piece"], false),
  coping: piece(["per_running_ft", "per_piece", "per_sqft"], true),
  column_balustrade: piece(["per_piece", "per_running_ft"], false),
  roof_tile: piece(["per_sqft", "per_piece"], true),
  fireplace: piece(["per_piece"], false),
  monument: piece(["per_piece"], false),
};
export const defaultPriceUnit = (t: ProductType): AnyPriceUnit => PRODUCT_RULES[t].units[0];

/** Stone name used when a chips / powder / pebbles seller leaves it empty:
 *  "Marble Chips" — it builds the URL and its own hub (/stone/marble-chips). */
export const genericStoneName = (category: string, t: ProductType): string => {
  const cat = category && category !== "other" ? (category.charAt(0).toUpperCase() + category.slice(1)).replace(/_/g, " ") : "Stone"; // "Sintered stone Chips", never "Sintered_stone"
  return `${cat} ${PRODUCT_TYPE_LABELS[t]}`;
};

/** The stone name a listing is filed under in the stone hubs. Chips / powder /
 *  pebbles never sit in a slab hub: whatever name the seller typed, they are
 *  filed under their generic hub ("Marble Chips" → /stone/marble-chips). */
export const hubNameOf = (l: { stoneName: string; stoneCategory?: string | null; productType?: string | null; form?: string | null }): string => {
  const t = productTypeOf(l);
  return isLooseProduct(t) ? genericStoneName(l.stoneCategory ?? "other", t) : l.stoneName;
};
/** The listing as the hub assignment sees it (loose products: generic name, no alternate names). */
export const hubView = <L extends { stoneName: string; stoneCategory?: string | null; productType?: string | null; form?: string | null; altNames?: string[] | null }>(l: L): L =>
  isLooseProduct(productTypeOf(l)) ? { ...l, stoneName: hubNameOf(l), altNames: [] } : l;

/* ───────── Product-type write rules (pure — the API's listingBody applies them) ───────── */

export class ProductFieldError extends Error {}

type ProductRow = {
  productType?: string | null; form?: string | null; finish?: string | null; stoneName?: string | null;
  stoneCategory?: string | null; priceUnit?: string | null; baseColour?: string | null;
  sizeRangesMm?: string[] | null; bagWeightKg?: number | null; surface?: string | null; applications?: string[] | null;
};

const colourField = (body: any, key: "baseColour" | "secondaryColour", out: Record<string, unknown>) => {
  const v = body?.[key];
  if (v === undefined) return;
  if (v === null || v === "") { out[key] = null; return; }
  if (typeof v !== "string" || !isStoneColour(v)) throw new ProductFieldError(`${key} is not a known colour`);
  out[key] = v;
};

const usesFor = (t: ProductType): readonly string[] =>
  PRODUCT_RULES[t].uses === "stone" ? APPLICATIONS : PRODUCT_RULES[t].uses === "chips" ? CHIP_USES : [];

/**
 * The fields a product type adds to / forces on a listing write.
 *   body     — the raw request body
 *   data     — the already-validated legacy fields (form, finish, priceUnit, applications…)
 *   existing — the stored listing on an update
 * A body WITHOUT productType is an older client (bulk, field capture, quick
 * edits): it behaves exactly as before and the type simply follows `form`.
 */
export const productPatch = (body: any, data: Record<string, any>, existing?: ProductRow | null): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  colourField(body, "baseColour", out);
  colourField(body, "secondaryColour", out);
  const raw = body?.productType;
  const sent = raw !== undefined && raw !== null && raw !== "";
  if (sent && !isProductType(raw)) throw new ProductFieldError("productType is not a known product type");

  if (!sent) {
    if (data.form && (!existing || formForProductType(productTypeOf(existing)) !== data.form))
      out.productType = productTypeFromForm(data.form);
    const t = (out.productType as ProductType | undefined) ?? (existing ? productTypeOf(existing) : undefined);
    if (t && data.priceUnit && !PRODUCT_RULES[t].units.includes(data.priceUnit))
      throw new ProductFieldError(`${ALL_PRICE_UNIT_LABELS[data.priceUnit as AnyPriceUnit]} is not a price unit for ${PRODUCT_TYPE_LABELS[t]}`);
    if (t && Array.isArray(data.applications)) out.applications = data.applications.filter((a: string) => usesFor(t).includes(a));
    return out;
  }

  const t = raw as ProductType;
  const rules = PRODUCT_RULES[t];
  out.productType = t;
  out.form = formForProductType(t);

  if (rules.surface) {
    const surface = body.surface ?? existing?.surface;
    if (!(CHIP_SURFACES as readonly string[]).includes(surface)) throw new ProductFieldError("Choose polished or unpolished");
    out.surface = surface;
  } else out.surface = null;

  if (!rules.finish) out.finish = t === "powder" ? "raw" : out.surface === "polished" ? "polished" : "unpolished";
  else if (!data.finish && !existing?.finish) throw new ProductFieldError("finish is required");
  if (!rules.thickness) out.thicknessMm = null;
  if (!rules.size) out.sizeDescription = null;

  if (rules.sizeRanges) {
    const picked: unknown = body.sizeRangesMm !== undefined ? body.sizeRangesMm : existing?.sizeRangesMm;
    const list = SIZE_RANGES_MM.filter((s) => Array.isArray(picked) && picked.includes(s));
    if (!list.length) throw new ProductFieldError("Choose at least one size range");
    out.sizeRangesMm = list;
  } else out.sizeRangesMm = [];

  const unit = data.priceUnit !== undefined ? data.priceUnit : existing?.priceUnit;
  if (unit && !rules.units.includes(unit)) throw new ProductFieldError(`Choose a price unit for ${PRODUCT_TYPE_LABELS[t]}`);
  if (unit === "per_bag") {
    const w = Number(body.bagWeightKg ?? existing?.bagWeightKg);
    if (!Number.isInteger(w) || w < 1 || w > BAG_WEIGHT_MAX_KG) throw new ProductFieldError(`Bag weight must be 1–${BAG_WEIGHT_MAX_KG} kg`);
    out.bagWeightKg = w;
  } else out.bagWeightKg = null;

  const colour = "baseColour" in out ? out.baseColour : existing?.baseColour;
  if (rules.colour === "required" && !colour) throw new ProductFieldError("Choose a colour");

  const uses = Array.isArray(data.applications) ? data.applications : existing?.applications;
  if (Array.isArray(uses)) out.applications = uses.filter((a: string) => usesFor(t).includes(a));

  if (rules.stoneName === "optional" && !data.stoneName && (!existing?.stoneName || body.stoneName === ""))
    out.stoneName = genericStoneName(data.stoneCategory ?? existing?.stoneCategory ?? "other", t);
  return out;
};
