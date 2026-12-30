/* eslint-disable */
// @generated — synced from the web repo (pakages/machinery-schema/form-rules.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Machinery listing form — which spec fields a CATEGORY (and the condition)
 * shows / requires, their labels, and the wizard step of every field. Read by
 * the seller form, its admin port AND the API (`assertComplete` uses
 * `machineryUsedNeeds`, so "used → year + hours" only applies where a machine
 * has an hour meter). Pure; tested in `form-rules.test.ts`.
 */
import type { MachineryCategory } from "./index";

export type Need = "required" | "optional" | "hidden";

export interface MachineryFormRule {
  /** `maxCutWidthInch` — hidden where a width means nothing. */
  cutWidth: Need;
  cutWidthLabel: string;
  power: Need;
  powerLabel: string;
  /** For a USED machine (a new one never asks hours; year stays optional). */
  usedYear: Need;
  usedHours: Need;
  /** "Comes with spare parts / tooling" tick. */
  includesParts: boolean;
  makeModel: Need;
  titleExample: string;
  descriptionHint: string;
}

export const MACHINERY_FORM_RULES: Record<MachineryCategory, MachineryFormRule> = {
  cutting: {
    cutWidth: "optional",
    cutWidthLabel: "Max cutting width (inch)",
    power: "optional",
    powerLabel: "Main motor power (kW)",
    usedYear: "required",
    usedHours: "required",
    includesParts: true,
    makeModel: "optional",
    titleExample: "e.g. Bridge saw, 3-axis, 2019",
    descriptionHint: "Blade size, table size, tilt, voltage (3-phase?), service history, why you are selling.",
  },
  polishing: {
    cutWidth: "optional",
    cutWidthLabel: "Max working width (inch)",
    power: "optional",
    powerLabel: "Motor power (kW)",
    usedYear: "required",
    usedHours: "required",
    includesParts: true,
    makeModel: "optional",
    titleExample: "e.g. 16-head line polisher, 2020",
    descriptionHint: "Number of heads, belt width, voltage, abrasives included, service history.",
  },
  handling: {
    cutWidth: "hidden",
    cutWidthLabel: "",
    power: "optional",
    powerLabel: "Power (kW)",
    usedYear: "required",
    usedHours: "optional",
    includesParts: false,
    makeModel: "optional",
    titleExample: "e.g. Gantry crane, 10 ton, 18 m span",
    descriptionHint: "Lifting capacity, span / reach, vacuum or clamp, voltage, inspection certificate.",
  },
  parts: {
    cutWidth: "hidden",
    cutWidthLabel: "",
    power: "optional",
    powerLabel: "Rated power (kW)",
    usedYear: "optional",
    usedHours: "hidden",
    includesParts: false,
    makeModel: "optional",
    titleExample: "e.g. Spindle motor 15 kW for bridge saw",
    descriptionHint: "Which machines it fits, part number, condition, quantity available.",
  },
  quarry: {
    cutWidth: "hidden",
    cutWidthLabel: "",
    power: "optional",
    powerLabel: "Power (kW)",
    usedYear: "required",
    usedHours: "required",
    includesParts: true,
    makeModel: "optional",
    titleExample: "e.g. Diamond wire saw machine, 55 kW",
    descriptionHint: "Wire length, flywheel size, diesel or electric, accessories, where it worked.",
  },
  hand_held: {
    cutWidth: "hidden",
    cutWidthLabel: "",
    power: "optional",
    powerLabel: "Power (kW)",
    usedYear: "optional",
    usedHours: "hidden",
    includesParts: true,
    makeModel: "optional",
    titleExample: "e.g. Hand-held stone router, 2.2 kW",
    descriptionHint: "Disc / bit size, speed, accessories in the box, warranty left.",
  },
  plant: {
    cutWidth: "hidden",
    cutWidthLabel: "",
    power: "optional",
    powerLabel: "Total power (kW)",
    usedYear: "required",
    usedHours: "required",
    includesParts: true,
    makeModel: "optional",
    titleExample: "e.g. Resin line for slabs, complete, 2018",
    descriptionHint: "Capacity per shift, what the line includes, floor space, dismantling and shipping.",
  },
};

export const machineryFormRule = (category: string | null | undefined): MachineryFormRule =>
  MACHINERY_FORM_RULES[(category as MachineryCategory) ?? "cutting"] ?? MACHINERY_FORM_RULES.cutting;

/** What a USED machine of this category must carry (API + forms). */
export const machineryUsedNeeds = (category: string | null | undefined): { year: boolean; hours: boolean } => {
  const r = machineryFormRule(category);
  return { year: r.usedYear === "required", hours: r.usedHours === "required" };
};

export const MACHINERY_STEP_LABELS = {
  product: "Machine",
  details: "Specs",
  price: "Price & location",
  media: "Video & photos",
  review: "Review",
} as const;

export const MACHINERY_STEP_HINTS = {
  product: "Category, type and condition — the specs step follows from these.",
  details: "Make, model and the specs buyers compare.",
  price: "Price, currency, where the machine is and shipping.",
  media: "A video of the machine running is required.",
  review: "Check everything, then submit for review.",
} as const;

export const MACHINERY_FIELD_STEP: Record<string, keyof typeof MACHINERY_STEP_LABELS> = {
  category: "product",
  machineType: "product",
  condition: "product",
  title: "product",
  make: "details",
  model: "details",
  year: "details",
  hoursRun: "details",
  maxCutWidthInch: "details",
  powerKw: "details",
  includesParts: "details",
  description: "details",
  currency: "price",
  priceAmount: "price",
  location: "price",
  shippingNote: "price",
  video: "media",
  photos: "media",
};

/** Field-level problems for the values a form holds (strings as typed). Empty = OK. */
export const machineryFormProblems = (v: {
  category: string;
  condition: string;
  title: string;
  year: string;
  hoursRun: string;
  location: string;
}): Record<string, string> => {
  const out: Record<string, string> = {};
  const r = machineryFormRule(v.category);
  if (!v.category) out.category = "Choose a category.";
  if (!v.condition) out.condition = "New or used?";
  if (!v.title.trim()) out.title = "Give the listing a title.";
  if (v.condition === "used") {
    if (r.usedYear === "required" && !v.year.trim()) out.year = "Year is required for a used machine.";
    if (r.usedHours === "required" && !v.hoursRun.trim()) out.hoursRun = "Hours run is required for a used machine.";
  }
  if (!v.location.trim()) out.location = "Where is the machine?";
  return out;
};
