/* eslint-disable */
// @generated — synced from the web repo (pakages/fixers-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Services (internally "fixers") — ONE source for the service types, their
 * sub-categories, statuses, limits and paths. Shared by the API validators,
 * the seller (provider) app, the admin console and the buyer pages.
 *
 * Vocabulary: public = "Services" / "provider"; code = Fixer*, FEATURE_FIXERS.
 * Money: PKR, record only. No fee setting — the StoneMarket fee is entered
 * per booking at the quote (amount or percent) and shown to the provider.
 */

export const SERVICE_TYPES = [
  "fixing_installation",
  "polishing_restoration",
  "cutting_fabrication",
  "transport_crane",
  "design_consultation",
  "other",
] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];
export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  fixing_installation: "Fixing & installation",
  polishing_restoration: "Polishing & restoration",
  cutting_fabrication: "Cutting & fabrication",
  transport_crane: "Transport & crane",
  design_consultation: "Design & consultation",
  other: "Other services",
};
export const SERVICE_TYPE_HINTS: Record<ServiceType, string> = {
  fixing_installation: "Mistri teams that lay, fix and finish stone on site",
  polishing_restoration: "Floor polishing, crystallisation, stain and scratch repair",
  cutting_fabrication: "Slab cutting, edge profiling, CNC and countertops",
  transport_crane: "Slab transport, crane loading, site delivery",
  design_consultation: "Material selection, layouts, site surveys",
  other: "Anything else stone-related",
};
export const SERVICE_TYPE_SLUGS: Record<ServiceType, string> = {
  fixing_installation: "fixing-installation",
  polishing_restoration: "polishing-restoration",
  cutting_fabrication: "cutting-fabrication",
  transport_crane: "transport-crane",
  design_consultation: "design-consultation",
  other: "other",
};
export const serviceTypeFromSlug = (slug: string): ServiceType | null =>
  (Object.entries(SERVICE_TYPE_SLUGS).find(([, s]) => s === slug)?.[0] as ServiceType | undefined) ?? null;

export interface Subcategory {
  key: string;
  label: string;
  slug: string;
}
/** Sub-categories per type. The first list is the original fixer speciality list (never changes);
 *  the others grew additively in Chunk 6a (category catalogue). Keys are stable — add, never rename. */
export const SUBCATEGORIES: Record<ServiceType, readonly Subcategory[]> = {
  fixing_installation: [
    { key: "flooring", label: "Flooring", slug: "flooring" },
    { key: "stairs", label: "Stairs", slug: "stairs" },
    { key: "kitchen_counter", label: "Kitchen counter", slug: "kitchen-counter" },
    { key: "vanity", label: "Vanity", slug: "vanity" },
    { key: "wall_cladding", label: "Wall cladding", slug: "wall-cladding" },
    { key: "gola_edge", label: "Gola edge", slug: "gola-edge" },
    { key: "polishing_grinding", label: "Polishing & grinding", slug: "polishing-grinding" },
    { key: "outdoor_paving", label: "Outdoor paving", slug: "outdoor-paving" },
    { key: "other", label: "Other", slug: "other" },
  ],
  polishing_restoration: [
    { key: "floor_polishing", label: "Floor polishing", slug: "floor-polishing" },
    { key: "crystallisation", label: "Crystallisation", slug: "crystallisation" },
    { key: "stain_scratch_repair", label: "Stain & scratch repair", slug: "stain-scratch-repair" },
    { key: "resealing", label: "Re-sealing", slug: "re-sealing" },
    { key: "repair_maintenance", label: "Repair & maintenance", slug: "repair-maintenance" },
    { key: "deep_cleaning", label: "Deep cleaning", slug: "deep-cleaning" },
  ],
  cutting_fabrication: [
    { key: "slab_cutting", label: "Slab cutting", slug: "slab-cutting" },
    { key: "edge_profiling", label: "Edge profiling", slug: "edge-profiling" },
    { key: "cnc_inlay", label: "CNC & inlay", slug: "cnc-inlay" },
    { key: "countertop_fabrication", label: "Countertop fabrication", slug: "countertop-fabrication" },
    { key: "carving_engraving", label: "Carving & engraving", slug: "carving-engraving" },
  ],
  transport_crane: [
    { key: "slab_transport", label: "Slab transport", slug: "slab-transport" },
    { key: "crane_loading", label: "Crane loading", slug: "crane-loading" },
    { key: "site_delivery", label: "Site delivery", slug: "site-delivery" },
    { key: "freight_forwarding", label: "Freight forwarding & export logistics", slug: "freight-forwarding" },
    { key: "container_loading", label: "Container loading & packing", slug: "container-loading" },
  ],
  design_consultation: [
    { key: "material_selection", label: "Material selection", slug: "material-selection" },
    { key: "layout_pattern", label: "Layout & pattern", slug: "layout-pattern" },
    { key: "site_survey", label: "Site survey", slug: "site-survey" },
    { key: "project_design", label: "Project design & drawings", slug: "project-design" },
    { key: "inspection_qc", label: "Inspection & quality checks", slug: "inspection-quality" },
  ],
  other: [
    { key: "memorial_graveyard", label: "Graves & memorial work", slug: "graves-memorials" },
    { key: "exhibition_stands", label: "Exhibition stands & displays", slug: "exhibition-stands" },
    { key: "other", label: "Other", slug: "other" },
  ],
};
export const subcategoriesFor = (type: ServiceType | string): readonly Subcategory[] => SUBCATEGORIES[type as ServiceType] ?? [];
export const subcategoryKeys = (type: ServiceType | string): string[] => subcategoriesFor(type).map((s) => s.key);
export const subcategoryLabel = (type: ServiceType | string, key: string | null | undefined): string =>
  subcategoriesFor(type).find((s) => s.key === key)?.label ?? (key ?? "");
export const subcategoryFromSlug = (type: ServiceType | string, slug: string): Subcategory | null =>
  subcategoriesFor(type).find((s) => s.slug === slug) ?? null;
export const subcategorySlug = (type: ServiceType | string, key: string): string => subcategoriesFor(type).find((s) => s.key === key)?.slug ?? key;

export const FIXER_STATUSES = ["draft", "pending_review", "active", "rejected", "suspended"] as const;
export type FixerStatus = (typeof FIXER_STATUSES)[number];
export const FIXER_STATUS_LABELS: Record<FixerStatus, string> = {
  draft: "Draft",
  pending_review: "Pending review",
  active: "Live",
  rejected: "Rejected",
  suspended: "Suspended",
};
export const ITEM_STATUSES = ["pending_review", "approved", "rejected"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const RATE_UNITS = ["per_sqft", "per_day", "per_job"] as const;
export type RateUnit = (typeof RATE_UNITS)[number];
export const RATE_UNIT_LABELS: Record<RateUnit, string> = { per_sqft: "per sq ft", per_day: "per day", per_job: "per job" };

export const AVAILABILITY = ["available", "busy", "unavailable"] as const;
export type Availability = (typeof AVAILABILITY)[number];
export const AVAILABILITY_LABELS: Record<Availability, string> = { available: "Available now", busy: "Busy — booking ahead", unavailable: "Not taking work" };

export const LANGUAGES = ["Urdu", "Punjabi", "Pashto", "Sindhi", "Balochi", "Saraiki", "Hindko", "English"] as const;

/**
 * Booking pipeline — the managed service job:
 *   new → quoted → confirmed → advance_received → assigned → in_progress →
 *   completed → settled, with cancelled / disputed as exits.
 */
export const BOOKING_STATUSES = [
  "new",
  "quoted",
  "confirmed",
  "advance_received",
  "assigned",
  "in_progress",
  "completed",
  "settled",
  "cancelled",
  "disputed",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  new: "New",
  quoted: "Quoted",
  confirmed: "Confirmed",
  advance_received: "Advance received",
  assigned: "Provider assigned",
  in_progress: "Work in progress",
  completed: "Completed",
  settled: "Settled",
  cancelled: "Cancelled",
  disputed: "Disputed",
};
/** Where each status may go next (admin). Cancel is allowed from any open state; dispute from assigned onwards. */
export const BOOKING_NEXT: Record<BookingStatus, readonly BookingStatus[]> = {
  new: ["quoted", "cancelled"],
  quoted: ["confirmed", "cancelled"],
  confirmed: ["advance_received", "cancelled"],
  advance_received: ["assigned", "cancelled"],
  assigned: ["in_progress", "cancelled", "disputed"],
  in_progress: ["completed", "disputed", "cancelled"],
  completed: ["settled", "disputed"],
  settled: [],
  cancelled: [],
  disputed: ["settled", "cancelled"],
};
export const bookingTransitionAllowed = (from: string, to: string): boolean =>
  (BOOKING_NEXT[from as BookingStatus] ?? []).includes(to as BookingStatus);
/** The order of the pipeline for progress rails. */
export const BOOKING_RAIL: readonly BookingStatus[] = ["new", "quoted", "confirmed", "advance_received", "assigned", "in_progress", "completed", "settled"];
/** Contact reveal: both sides learn the other's first name only once a provider is assigned. */
export const CONTACT_REVEALED_FROM: readonly BookingStatus[] = ["assigned", "in_progress", "completed", "settled", "disputed"];
export const contactRevealed = (status: string): boolean => CONTACT_REVEALED_FROM.includes(status as BookingStatus);
/** Cancellation by the buyer is self-serve only before a provider is assigned. */
export const BUYER_CANCELLABLE: readonly BookingStatus[] = ["new", "quoted", "confirmed", "advance_received"];

export const FEE_MODES = ["amount", "percent"] as const;
export type FeeMode = (typeof FEE_MODES)[number];
/** The StoneMarket fee for one booking: a PKR amount, or a percent of the labour amount. */
export const computeFee = (mode: string | null | undefined, value: number | null | undefined, labourAmount: number | null | undefined): number | null => {
  if (!mode || value == null || !Number.isFinite(value)) return null;
  if (mode === "amount") return Math.round(value);
  if (mode === "percent") return labourAmount != null ? Math.round((labourAmount * value) / 100) : null;
  return null;
};
export const computeTotal = (labourAmount: number | null | undefined, materialsAmount: number | null | undefined): number | null =>
  labourAmount == null && materialsAmount == null ? null : (labourAmount ?? 0) + (materialsAmount ?? 0);
export const advanceFor = (total: number | null | undefined, percent: number): number | null =>
  total == null ? null : Math.round((total * percent) / 100);
/** Provider payout = agreed labour minus the fee (record only). */
export const payoutFor = (labourAmount: number | null | undefined, feeAmount: number | null | undefined): number | null =>
  labourAmount == null ? null : Math.max(0, labourAmount - (feeAmount ?? 0));

export const DEFAULT_ADVANCE_PERCENT = 30;

export const FIXER_LIMITS = {
  introMax: 1500,
  displayNameMax: 60,
  maxCities: 6,
  maxAreas: 12,
  maxItems: 30,
  maxItemPhotos: 8,
  maxItemVideos: 1,
  maxSitePhotos: 5,
  minApprovedItems: 1,
  notesMax: 1500,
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
export const citySlug = (city: string): string => slugify(city);

/** /services/<name>-<city>-<id> — the public provider page. */
export const publicFixerPath = (f: { id: string; displayName: string; cities?: string[] | null }): string =>
  `/services/${slugify(`${f.displayName} ${f.cities?.[0] ?? ""}`) || "provider"}-${f.id}`;
export const serviceTypePath = (type: ServiceType | string): string => `/services/${SERVICE_TYPE_SLUGS[type as ServiceType] ?? type}`;
export const subcategoryPath = (type: ServiceType | string, key: string): string => `${serviceTypePath(type)}/${subcategorySlug(type, key)}`;

/** "PKR 60–90 per sq ft", "PKR 2,500 per day", "Rates on request". */
export const fixerRateLabel = (f: { rateMin?: number | null; rateMax?: number | null; rateUnit?: string | null }): string => {
  const unit = RATE_UNIT_LABELS[(f.rateUnit as RateUnit) ?? "per_sqft"] ?? "";
  const fmt = (n: number) => n.toLocaleString("en-US");
  if (f.rateMin && f.rateMax && f.rateMax !== f.rateMin) return `PKR ${fmt(f.rateMin)}–${fmt(f.rateMax)} ${unit}`;
  const one = f.rateMin ?? f.rateMax;
  return one ? `PKR ${fmt(one)} ${unit}` : "Rates on request";
};

/** Services-line reviews are tagged "services" on the shared review model. */
export const REVIEW_VERTICAL_SERVICES = "services" as const;
