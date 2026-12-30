/* eslint-disable */
// @generated — synced from the web repo (pakages/fixers-schema/form-rules.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Services (provider) forms — what a SERVICE TYPE shows, how it charges and
 * what the fields are called, plus the wizard steps of the provider profile
 * and the portfolio item. Read by the seller forms and their admin ports.
 * Pure; tested in `form-rules.test.ts`. The API accepts every rate unit, so a
 * profile keeps its unit: `rateUnitChoices` adds the current one.
 */
import type { RateUnit, ServiceType } from "./index";

export type Need = "required" | "optional" | "hidden";

export interface ServiceFormRule {
  rateUnits: readonly RateUnit[];
  defaultRateUnit: RateUnit;
  /** "Materials note" — what is extra (adhesive, grout, fuel). */
  materials: Need;
  materialsLabel: string;
  materialsExample: string;
  teamSize: Need;
  areasLabel: string;
  introExample: string;
  /** Portfolio item: is "stone used" meaningful for this work? */
  itemStone: Need;
  itemTitleExample: string;
}

export const SERVICE_FORM_RULES: Record<ServiceType, ServiceFormRule> = {
  fixing_installation: {
    rateUnits: ["per_sqft", "per_day", "per_job"],
    defaultRateUnit: "per_sqft",
    materials: "optional",
    materialsLabel: "Materials note",
    materialsExample: "e.g. adhesive and grout extra; buyer supplies the stone",
    teamSize: "optional",
    areasLabel: "Areas (optional)",
    introExample: "Floors, stairs, cladding you are known for, how you quote, what the buyer should prepare…",
    itemStone: "optional",
    itemTitleExample: "e.g. Ziarat White floor, 1,200 sq ft, DHA Lahore",
  },
  polishing_restoration: {
    rateUnits: ["per_sqft", "per_day", "per_job"],
    defaultRateUnit: "per_sqft",
    materials: "optional",
    materialsLabel: "Materials note",
    materialsExample: "e.g. polishing powder and crystallizer included",
    teamSize: "optional",
    areasLabel: "Areas (optional)",
    introExample: "Grinding, honing, crystallizing — machines you use, how long a floor takes…",
    itemStone: "optional",
    itemTitleExample: "e.g. Marble floor restored to high gloss, 800 sq ft",
  },
  cutting_fabrication: {
    rateUnits: ["per_job", "per_sqft", "per_day"],
    defaultRateUnit: "per_job",
    materials: "optional",
    materialsLabel: "Materials note",
    materialsExample: "e.g. edge profiles extra; buyer brings the slab",
    teamSize: "optional",
    areasLabel: "Areas (optional)",
    introExample: "Kitchen tops, edge profiles, CNC work — machines in your workshop, turnaround…",
    itemStone: "optional",
    itemTitleExample: "e.g. Black Galaxy kitchen top with ogee edge",
  },
  transport_crane: {
    rateUnits: ["per_job", "per_day"],
    defaultRateUnit: "per_job",
    materials: "optional",
    materialsLabel: "What is included",
    materialsExample: "e.g. fuel and loading labour included; tolls extra",
    teamSize: "optional",
    areasLabel: "Routes / areas (optional)",
    introExample: "Vehicles and crane capacity, routes you run, how you secure slabs…",
    itemStone: "hidden",
    itemTitleExample: "e.g. 20 slabs moved Karachi → Lahore on an A-frame truck",
  },
  design_consultation: {
    rateUnits: ["per_job", "per_day"],
    defaultRateUnit: "per_job",
    materials: "hidden",
    materialsLabel: "",
    materialsExample: "",
    teamSize: "hidden",
    areasLabel: "Areas (optional)",
    introExample: "Projects you design, how a consultation works, site visits or online…",
    itemStone: "optional",
    itemTitleExample: "e.g. Lobby stone layout and selection, Bahria Town",
  },
  other: {
    rateUnits: ["per_job", "per_day", "per_sqft"],
    defaultRateUnit: "per_job",
    materials: "optional",
    materialsLabel: "Materials note",
    materialsExample: "e.g. what is included and what is extra",
    teamSize: "optional",
    areasLabel: "Areas (optional)",
    introExample: "The work you do, how you quote, what the buyer should prepare…",
    itemStone: "optional",
    itemTitleExample: "e.g. Short title of the job",
  },
};

export const serviceFormRule = (type: string | null | undefined): ServiceFormRule =>
  SERVICE_FORM_RULES[(type as ServiceType) ?? "other"] ?? SERVICE_FORM_RULES.other;

/** Rate units offered for a type, plus the profile's current unit if it is outside them. */
export const rateUnitChoices = (type: string | null | undefined, current?: string | null): RateUnit[] => {
  const base = [...serviceFormRule(type).rateUnits];
  if (current && !base.includes(current as RateUnit)) base.push(current as RateUnit);
  return base;
};

/** Provider profile wizard (keys = LISTING_STEPS). */
export const PROFILE_STEP_LABELS = {
  product: "Service",
  details: "About you",
  price: "Rates & area",
  media: "Photo & video",
  review: "Review",
} as const;

export const PROFILE_STEP_HINTS = {
  product: "Your service type and specialities — rates and examples follow from it.",
  details: "Your name, team, experience and languages.",
  price: "Cities you work in, rates and availability.",
  media: "A clear photo of you or your team; the intro video is optional.",
  review: "Check everything, then save. StoneMarket reviews new profiles.",
} as const;

export const PROFILE_FIELD_STEP: Record<string, keyof typeof PROFILE_STEP_LABELS> = {
  serviceType: "product",
  specialities: "product",
  displayName: "details",
  teamName: "details",
  experienceYears: "details",
  teamSize: "details",
  intro: "details",
  languages: "details",
  cities: "price",
  areas: "price",
  rateMin: "price",
  rateMax: "price",
  rateUnit: "price",
  materialsNote: "price",
  availability: "price",
  availableFrom: "price",
  photo: "media",
  video: "media",
};

/** Portfolio item wizard: the job, then photos, then review (no price step). */
export const PORTFOLIO_STEPS = ["product", "media", "review"] as const;
export const PORTFOLIO_STEP_LABELS = { product: "The job", media: "Photos & video", review: "Review" } as const;
export const PORTFOLIO_STEP_HINTS = {
  product: "What you did, where and with which stone.",
  media: "At least one photo; up to 8, and one optional video.",
  review: "Check it, then finish — StoneMarket reviews every item.",
} as const;

/** Profile problems for the values a form holds (strings as typed). Empty = OK. */
export const profileFormProblems = (v: {
  serviceType: string;
  specialities: readonly string[];
  displayName: string;
  cities: readonly string[];
  rateMin: string;
  rateMax: string;
}): Record<string, string> => {
  const out: Record<string, string> = {};
  if (!v.serviceType) out.serviceType = "Choose your service type.";
  if (!v.specialities.length) out.specialities = "Tick at least one speciality.";
  if (!v.displayName.trim()) out.displayName = "Enter the name buyers will see.";
  if (!v.cities.length) out.cities = "Add at least one city.";
  const lo = Number(v.rateMin);
  const hi = Number(v.rateMax);
  if (v.rateMin.trim() && v.rateMax.trim() && hi < lo) out.rateMax = "Rate to must be at least Rate from.";
  return out;
};
