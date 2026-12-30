/* eslint-disable */
// @generated — synced from the web repo (pakages/supplies-schema/form-rules.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Supplies listing form — what a CATEGORY sells by (price units, default),
 * which product fields fit it, spec placeholders, and the wizard step of
 * every field. Read by the seller form and its admin port. Pure; tested in
 * `form-rules.test.ts`. The API accepts every unit, so an older row keeps its
 * unit: `supplyUnitChoices` adds the row's current unit to the list.
 */
import type { SupplyCategory, SupplyPriceUnit } from "./index";

export type Need = "required" | "optional" | "hidden";

export interface SupplyFormRule {
  units: readonly SupplyPriceUnit[];
  defaultUnit: SupplyPriceUnit;
  /** Brand / model / made in — consumables are bought by brand. */
  brand: Need;
  model: Need;
  madeIn: Need;
  specHints: readonly string[];
  titleExample: string;
}

const TOOL = (units: readonly SupplyPriceUnit[], defaultUnit: SupplyPriceUnit, specHints: readonly string[], titleExample: string): SupplyFormRule => ({
  units,
  defaultUnit,
  brand: "optional",
  model: "optional",
  madeIn: "optional",
  specHints,
  titleExample,
});

const CHEM = (units: readonly SupplyPriceUnit[], defaultUnit: SupplyPriceUnit, specHints: readonly string[], titleExample: string): SupplyFormRule => ({
  units,
  defaultUnit,
  brand: "optional",
  model: "hidden",
  madeIn: "optional",
  specHints,
  titleExample,
});

const ACC = (units: readonly SupplyPriceUnit[], defaultUnit: SupplyPriceUnit, specHints: readonly string[], titleExample: string, model: Need = "hidden"): SupplyFormRule => ({
  units,
  defaultUnit,
  brand: "optional",
  model,
  madeIn: "optional",
  specHints,
  titleExample,
});

export const SUPPLY_FORM_RULES: Record<SupplyCategory, SupplyFormRule> = {
  blades_discs: TOOL(["per_piece", "per_set", "per_box"], "per_piece", ["Diameter", "Bore", "Segment height", "For stone", "Wet / dry"], "e.g. 350 mm diamond blade for granite"),
  segments: TOOL(["per_set", "per_piece", "per_box"], "per_set", ["Size", "Segments per set", "For blade diameter", "For stone"], "e.g. Granite segments for 1600 mm blade, set of 108"),
  wire_saw: TOOL(["per_metre", "per_piece"], "per_metre", ["Bead diameter", "Beads per metre", "For machine", "For stone"], "e.g. 11.5 mm diamond wire for quarry"),
  router_bits: TOOL(["per_piece", "per_set"], "per_piece", ["Profile", "Diameter", "Shank", "For machine"], "e.g. Ogee router bit, 30 mm, CNC"),
  abrasives_pads: TOOL(["per_set", "per_piece", "per_box"], "per_set", ["Grit", "Diameter", "Wet / dry", "Backing"], "e.g. 4 in polishing pads, set of 7 grits"),
  drill_bits: TOOL(["per_piece", "per_set", "per_box"], "per_piece", ["Diameter", "Length", "Thread", "Wet / dry"], "e.g. 35 mm core drill bit for marble"),
  hand_tools: TOOL(["per_piece", "per_set"], "per_piece", ["Size", "Material", "Use"], "e.g. Slab suction lifter, double cup"),
  sandblasting: TOOL(["per_kg", "per_pack", "per_piece"], "per_kg", ["Grit size", "Material", "Pack size"], "e.g. Aluminium oxide grit 60, 25 kg bag"),
  adhesives_epoxy: CHEM(["per_kg", "per_litre", "per_pack", "per_piece"], "per_kg", ["Pack size", "Colour", "Curing time", "Indoor / outdoor"], "e.g. Knife-grade marble epoxy, 1 kg, clear"),
  sealers_coatings: CHEM(["per_litre", "per_pack", "per_piece"], "per_litre", ["Pack size", "Coverage", "Finish (wet look / natural)", "Drying time"], "e.g. Penetrating stone sealer, 5 litre"),
  cleaners: CHEM(["per_litre", "per_pack", "per_piece"], "per_litre", ["Pack size", "For stone", "Dilution", "pH"], "e.g. Neutral marble cleaner, 1 litre"),
  colour_enhancers: CHEM(["per_litre", "per_pack", "per_piece"], "per_litre", ["Pack size", "Coverage", "For stone", "Finish"], "e.g. Colour enhancer for black granite, 1 litre"),
  resin_backing: CHEM(["per_kg", "per_litre", "per_pack"], "per_kg", ["Pack size", "Mix ratio", "Pot life", "Curing time"], "e.g. Slab backing resin, 20 kg kit"),
  anchors_fixings: ACC(["per_box", "per_pack", "per_piece"], "per_box", ["Material", "Size", "Load rating", "Pieces per box"], "e.g. Stainless cladding anchors, box of 100"),
  mesh_backing: ACC(["per_metre", "per_piece", "per_pack"], "per_metre", ["Width", "Mesh size", "Material", "Roll length"], "e.g. Fibreglass backing mesh, 1 m wide"),
  safety_gear: ACC(["per_piece", "per_pack", "per_set"], "per_piece", ["Size", "Standard", "Material"], "e.g. Silica dust mask, FFP3, pack of 10", "optional"),
  racks_displays: ACC(["per_piece", "per_set"], "per_piece", ["Size", "Capacity", "Material"], "e.g. A-frame slab rack, 2 ton"),
  packing: ACC(["per_piece", "per_pack", "per_metre", "per_kg"], "per_piece", ["Size", "Material", "Pack quantity"], "e.g. Wooden slab crate, export grade"),
};

export const supplyFormRule = (category: string | null | undefined): SupplyFormRule | null =>
  (category && SUPPLY_FORM_RULES[category as SupplyCategory]) || null;

/** The units offered for a category, plus a row's current unit if it is outside them. */
export const supplyUnitChoices = (category: string | null | undefined, current?: string | null): SupplyPriceUnit[] => {
  const r = supplyFormRule(category);
  const base = r ? [...r.units] : (["per_piece", "per_pack", "per_set", "per_box", "per_kg", "per_litre", "per_metre"] as SupplyPriceUnit[]);
  if (current && !base.includes(current as SupplyPriceUnit)) base.push(current as SupplyPriceUnit);
  return base;
};

export const SUPPLY_STEP_LABELS = {
  product: "Product",
  details: "Details & specs",
  price: "Price & stock",
  media: "Photos & video",
  review: "Review",
} as const;

export const SUPPLY_STEP_HINTS = {
  product: "Category, brand and model — buyers of consumables search by brand.",
  details: "Specs buyers compare and a short description.",
  price: "Price per unit, minimum order, stock and city.",
  media: "At least one photo is required; a video is optional.",
  review: "Check everything, then submit for review.",
} as const;

export const SUPPLY_FIELD_STEP: Record<string, keyof typeof SUPPLY_STEP_LABELS> = {
  category: "product",
  title: "product",
  brand: "product",
  model: "product",
  madeIn: "product",
  specs: "details",
  description: "details",
  priceOnRequest: "price",
  priceAmount: "price",
  priceUnit: "price",
  moq: "price",
  stockStatus: "price",
  city: "price",
  photos: "media",
  video: "media",
};

/** Field-level problems for the values a form holds (strings as typed). Empty = OK. */
export const supplyFormProblems = (v: {
  category: string;
  title: string;
  priceOnRequest: boolean;
  priceAmount: string;
  priceUnit: string;
  city: string;
}): Record<string, string> => {
  const out: Record<string, string> = {};
  if (!v.category) out.category = "Choose a category.";
  if (!v.title.trim()) out.title = "Give the product a title.";
  if (!v.priceOnRequest && !v.priceAmount.trim()) out.priceAmount = "Enter a price, or choose price on inquiry.";
  if (!v.priceOnRequest && !v.priceUnit) out.priceUnit = "Price per what?";
  if (!v.city.trim()) out.city = "Which city is the stock in?";
  return out;
};
