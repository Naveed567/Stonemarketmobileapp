/* eslint-disable */
// @generated — synced from the web repo (pakages/listing-schema/listing-steps.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * The stone listing form as a step-by-step wizard (seller
 * `shared/modules/listings/listing-form.tsx` and the admin port in
 * `dashboard/listings/new`). Purely presentational: the same fields, the same
 * payload, the same PRODUCT_RULES validation — this file only says WHICH step
 * shows a field, so a failed save can jump to the step holding the first
 * problem, and how `?step=` is read. Pure; tested in `listing-steps.test.ts`.
 */

export const LISTING_STEPS = ["product", "details", "price", "media", "review"] as const;
export type ListingStep = (typeof LISTING_STEPS)[number];

export const LISTING_STEP_LABELS: Record<ListingStep, string> = {
  product: "Product",
  details: "Details",
  price: "Price & stock",
  media: "Photos & video",
  review: "Review",
};

/** One line under the step title. */
export const LISTING_STEP_HINTS: Record<ListingStep, string> = {
  product: "What you are selling — only this product's fields come next.",
  details: "Title, finish, origin and sizes buyers filter by.",
  price: "Price, stock and the city where the stone is.",
  media: "A video is required. Photos help the listing rank higher.",
  review: "Check everything, then submit.",
};

/**
 * Field → step. Keys are the form field names (react-hook-form names on the
 * seller form, the values keys on the admin form) plus the names the forms use
 * for the fields they own outside the form state (`type`, `colour`, `surface`,
 * `sizes`, `bag`, `seller`, `video`).
 */
export const LISTING_FIELD_STEP: Record<string, ListingStep> = {
  // product
  seller: "product",
  type: "product",
  productType: "product",
  stoneCategory: "product",
  stoneName: "product",
  altNames: "product",
  brand: "product",
  colour: "product",
  baseColour: "product",
  secondaryColour: "product",
  // details
  title: "details",
  description: "details",
  finish: "details",
  surface: "details",
  originType: "details",
  originCountry: "details",
  originCity: "details",
  applications: "details",
  sizes: "details",
  sizeRangesMm: "details",
  thicknessMm: "details",
  sizeDescription: "details",
  // price & stock
  priceType: "price",
  priceAmount: "price",
  priceUnit: "price",
  bag: "price",
  bagWeightKg: "price",
  availableQuantity: "price",
  city: "price",
  // media
  video: "media",
  photos: "media",
};

/** The form-state fields shown on a step (for a per-step `trigger([...])`). */
export const fieldsOfStep = (step: ListingStep): string[] =>
  Object.keys(LISTING_FIELD_STEP).filter((f) => LISTING_FIELD_STEP[f] === step);

export const stepIndex = (step: ListingStep): number => LISTING_STEPS.indexOf(step);

export const isListingStep = (v: unknown): v is ListingStep =>
  typeof v === "string" && (LISTING_STEPS as readonly string[]).includes(v);

/** The step of a field name; unknown names fall back to the first step. */
export const stepOfField = (field: string): ListingStep => LISTING_FIELD_STEP[field] ?? "product";

/** Earliest step among failing fields (form order), or null when none fail. */
export const firstStepWithError = (fields: readonly string[]): ListingStep | null => {
  let best: ListingStep | null = null;
  for (const f of fields) {
    const s = stepOfField(f);
    if (best === null || stepIndex(s) < stepIndex(best)) best = s;
  }
  return best;
};

/** The first failing field that sits on `step` (form order of `order`). */
export const firstErrorOnStep = (
  step: ListingStep,
  failing: readonly string[],
  order: readonly string[] = Object.keys(LISTING_FIELD_STEP)
): string | null => {
  const onStep = failing.filter((f) => stepOfField(f) === step);
  if (!onStep.length) return null;
  const ranked = [...onStep].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  });
  return ranked[0];
};

/**
 * `?step=` → the step to open. A new listing can only open a step it has
 * reached (`maxReached` = index of the furthest step unlocked); an existing
 * listing may open any step. Unknown values → the first step.
 */
export const stepFromParam = (raw: string | null | undefined, maxReached: number): ListingStep => {
  if (!isListingStep(raw)) return LISTING_STEPS[0];
  return stepIndex(raw) <= Math.max(0, maxReached) ? raw : LISTING_STEPS[Math.max(0, Math.min(maxReached, LISTING_STEPS.length - 1))];
};

/** A step in the stepper can be clicked when it was reached already. */
export const canVisitStep = (step: ListingStep, maxReached: number): boolean => stepIndex(step) <= maxReached;

/** Percent for the progress bar: step 1 of 5 = 20 %, the review step = 100 %. */
export const stepProgress = (step: ListingStep): number =>
  Math.round(((stepIndex(step) + 1) / LISTING_STEPS.length) * 100);

export const nextStep = (step: ListingStep): ListingStep | null => LISTING_STEPS[stepIndex(step) + 1] ?? null;
export const prevStep = (step: ListingStep): ListingStep | null =>
  stepIndex(step) > 0 ? LISTING_STEPS[stepIndex(step) - 1] : null;

/** `?step=` written back into a query string, other params kept. */
export const withStepParam = (search: string, step: ListingStep): string => {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  params.set("step", step);
  return `?${params.toString()}`;
};
