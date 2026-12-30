/* eslint-disable */
// @generated — synced from the web repo (pakages/blocks-schema/form-rules.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Block-lot listing form — fields that follow the TERMS and the PRICE BASIS,
 * labels / examples that follow the quarry country, and the wizard step of
 * every field. Read by the seller form and its admin port. Pure; tested in
 * `form-rules.test.ts`. API rule kept in step: FOB needs a loading port.
 */
export type Need = "required" | "optional" | "hidden";

export interface BlockFormRule {
  /** Loading port: FOB needs one; EXW quarry does not ask. */
  port: Need;
  /** Size L×W×H — needed to price per m³. */
  dims: Need;
  /** Average weight per block — needed to price per tonne. */
  weight: Need;
}

export const blockFormRule = (v: { terms?: string | null; priceBasis?: string | null; priceAmount?: string | number | null }): BlockFormRule => {
  const priced = v.priceAmount != null && String(v.priceAmount).trim() !== "";
  return {
    port: v.terms === "fob" ? "required" : "hidden",
    dims: priced && v.priceBasis === "per_m3" ? "required" : "optional",
    weight: priced && v.priceBasis !== "per_m3" ? "required" : "optional",
  };
};

/** Placeholders that fit the quarry country (PK lots read as Pakistani). */
export const blockExamples = (country: string | null | undefined) => {
  const c = (country ?? "").toUpperCase();
  if (c === "PK") return { stone: "Ziarat White", quarry: "e.g. Ziarat, Balochistan", port: "e.g. Karachi (Port Qasim)", title: "e.g. Ziarat White marble blocks, 12 pcs, Grade A" };
  if (c === "TR") return { stone: "Afyon White", quarry: "e.g. Afyon, İscehisar", port: "e.g. Izmir", title: "e.g. Afyon White marble blocks, 8 pcs, Grade A" };
  if (c === "IT") return { stone: "Statuario", quarry: "e.g. Carrara", port: "e.g. La Spezia", title: "e.g. Statuario marble blocks, 4 pcs" };
  return { stone: "trade name of the stone", quarry: "e.g. quarry or region", port: "e.g. nearest sea port", title: "e.g. White marble blocks, 10 pcs, Grade A" };
};

export const BLOCK_STEP_LABELS = {
  product: "Stone",
  details: "Block size",
  price: "Price & terms",
  media: "Video & photos",
  review: "Review",
} as const;

export const BLOCK_STEP_HINTS = {
  product: "The stone, where it is quarried and its grade.",
  details: "Typical block size and weight, how many blocks, lead time.",
  price: "Price per tonne or per m³, terms and minimum order.",
  media: "A video of the block face is required.",
  review: "Check everything, then submit for review.",
} as const;

export const BLOCK_FIELD_STEP: Record<string, keyof typeof BLOCK_STEP_LABELS> = {
  title: "product",
  stoneName: "product",
  stoneType: "product",
  originCountry: "product",
  quarry: "product",
  grade: "product",
  lengthCm: "details",
  widthCm: "details",
  heightCm: "details",
  avgWeightTonnes: "details",
  blocksAvailable: "details",
  leadTimeDays: "details",
  description: "details",
  currency: "price",
  priceAmount: "price",
  priceBasis: "price",
  terms: "price",
  port: "price",
  minOrderBlocks: "price",
  video: "media",
  photos: "media",
};

/** Field-level problems for the values a form holds (strings as typed). Empty = OK. */
export const blockFormProblems = (v: {
  title: string;
  stoneName: string;
  originCountry: string;
  terms: string;
  port: string;
  priceBasis: string;
  priceAmount: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  avgWeightTonnes: string;
  blocksAvailable: string;
  minOrderBlocks: string;
}): Record<string, string> => {
  const r = blockFormRule(v);
  const out: Record<string, string> = {};
  if (!v.title.trim()) out.title = "Give the lot a title.";
  if (!v.stoneName.trim()) out.stoneName = "Which stone is it?";
  if (!v.originCountry) out.originCountry = "Select the quarry country.";
  if (r.port === "required" && !v.port.trim()) out.port = "FOB terms need a loading port.";
  if (r.dims === "required") {
    for (const k of ["lengthCm", "widthCm", "heightCm"] as const) if (!v[k].trim()) out[k] = "Needed to price per m³.";
  }
  if (r.weight === "required" && !v.avgWeightTonnes.trim()) out.avgWeightTonnes = "Needed to price per tonne.";
  const avail = Number(v.blocksAvailable);
  const moq = Number(v.minOrderBlocks);
  if (v.blocksAvailable.trim() && v.minOrderBlocks.trim() && moq > avail) out.minOrderBlocks = "Minimum order cannot be more than the blocks available.";
  return out;
};
