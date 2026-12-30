/**
 * Stone listing form — pure (tested in model.test.ts). Field for field the
 * seller web form (`apps/seller-ui/src/shared/modules/listings/listing-form.tsx`):
 * the product type comes first and `PRODUCT_RULES` decides which fields show,
 * which are required and which price units fit. The rules are the API's
 * (`listingBody` in listings.controller.ts + `productPatch` in the shared
 * schema), so a form that validates here is accepted there.
 */
import {
  ALL_PRICE_UNITS,
  APPLICATIONS,
  APPLICATION_SUGGESTIONS,
  BAG_WEIGHTS_KG,
  BAG_WEIGHT_MAX_KG,
  CHIP_SURFACES,
  CHIP_USES,
  FIELD_LIMITS,
  ORIGIN_TYPES,
  PRICE_TYPES,
  PRODUCT_RULES,
  SIZE_RANGES_MM,
  STONE_CATEGORIES,
  STONE_FINISHES,
  formForProductType,
  isLooseProduct,
  isProductType,
  productTypeOf,
  showBrandField,
  type AnyPriceUnit,
  type ProductFieldRules,
  type ProductType,
  type StoneCategory,
} from '@shared/listing-schema';
import { LISTING_STEPS, firstErrorOnStep, firstStepWithError, stepOfField, type ListingStep } from '@shared/listing-schema/listing-steps';
import { colourFromName, isStoneColour, type StoneColour } from '@shared/stone-schema';

import { numText, toInt } from '../kit/format';
import type { ChipSurface, ListingOp, ListingPayload, SellerListingBase, StoneFinish, StoneOrigin, StonePriceType } from './types';

export type BagChoice = `${(typeof BAG_WEIGHTS_KG)[number]}` | 'other';

export interface ListingForm {
  productType: ProductType | '';
  stoneCategory: StoneCategory | '';
  stoneName: string;
  brand: string;
  baseColour: StoneColour | '';
  secondaryColour: StoneColour | '';
  title: string;
  description: string;
  finish: StoneFinish | '';
  surface: ChipSurface | '';
  originType: StoneOrigin;
  originCountry: string;
  originCity: string;
  applications: string[];
  sizeRangesMm: string[];
  thicknessMm: string;
  sizeDescription: string;
  priceType: StonePriceType;
  priceAmount: string;
  priceUnit: AnyPriceUnit;
  /** Bag weight: one of the usual weights, or "other" + the typed number. */
  bagChoice: BagChoice;
  bagOther: string;
  availableQuantity: string;
  city: string;
  /** What the seller chose by hand — the auto-fills (colour, unit, uses) stop touching those. Not part of the listing. */
  touched: { colour: boolean; unit: boolean; uses: boolean };
}

/** Field names are the form's own; the step each one sits on comes from `LISTING_FIELD_STEP`. */
export type ListingField = Exclude<keyof ListingForm, 'touched' | 'bagChoice' | 'bagOther'> | 'bagWeightKg';
export type ListingErrors = Partial<Record<ListingField, string>>;

/** Labels of the pricing select on the web form (`configs/constants.ts` — they are not in `pakages/`). */
export const PRICE_TYPE_LABELS: Record<StonePriceType, string> = {
  fixed: 'Fixed price',
  negotiable: 'Negotiable',
  on_request: 'Price on request',
};

/** The form's fields in the order the seller meets them (errors are reported in this order). */
export const FIELD_ORDER: readonly ListingField[] = [
  'productType',
  'stoneCategory',
  'stoneName',
  'brand',
  'baseColour',
  'secondaryColour',
  'title',
  'description',
  'finish',
  'surface',
  'originType',
  'originCountry',
  'originCity',
  'applications',
  'sizeRangesMm',
  'thicknessMm',
  'sizeDescription',
  'priceType',
  'priceAmount',
  'priceUnit',
  'bagWeightKg',
  'availableQuantity',
  'city',
];

const DEFAULT_BAG: BagChoice = `${BAG_WEIGHTS_KG[0]}`;

export const rulesOf = (form: Pick<ListingForm, 'productType'>): ProductFieldRules | null => (form.productType ? PRODUCT_RULES[form.productType] : null);

/** The suitable-for list a product type offers (`usesOf` on the web form). */
export const usesFor = (t: ProductType): readonly string[] => (PRODUCT_RULES[t].uses === 'stone' ? APPLICATIONS : PRODUCT_RULES[t].uses === 'chips' ? CHIP_USES : []);

/** Brand exists for manufactured tiles only (`showBrandField`). */
export const brandVisible = (form: Pick<ListingForm, 'productType' | 'stoneCategory'>): boolean =>
  showBrandField(form.stoneCategory, form.productType ? formForProductType(form.productType) : '');

/** A new listing: the web form's defaults; the city starts as the seller's own. */
export const emptyForm = (profile?: { city?: string | null } | null): ListingForm => ({
  productType: '',
  stoneCategory: '',
  stoneName: '',
  brand: '',
  baseColour: '',
  secondaryColour: '',
  title: '',
  description: '',
  finish: '',
  surface: '',
  originType: 'local',
  originCountry: '',
  originCity: '',
  applications: [],
  sizeRangesMm: [],
  thicknessMm: '',
  sizeDescription: '',
  priceType: 'fixed',
  priceAmount: '',
  priceUnit: 'per_sqft',
  bagChoice: DEFAULT_BAG,
  bagOther: '',
  availableQuantity: '',
  city: profile?.city?.trim() ?? '',
  touched: { colour: false, unit: false, uses: false },
});

const oneOf = <T extends string>(list: readonly T[], value: unknown, fallback: T): T => (list.includes(value as T) ? (value as T) : fallback);
const oneOfOrEmpty = <T extends string>(list: readonly T[], value: unknown): T | '' => (list.includes(value as T) ? (value as T) : '');
const colourOrEmpty = (value: unknown): StoneColour | '' => (typeof value === 'string' && isStoneColour(value) ? value : '');

/**
 * A saved listing → the form (`valuesFromListing` + the edit-mode effect of the
 * web form): saved uses and unit are the seller's choice; an old listing with
 * no colour still gets the colour of its name.
 */
export const formFromRow = (row: Partial<SellerListingBase>): ListingForm => {
  const productType = productTypeOf(row);
  const savedColour = colourOrEmpty(row.baseColour);
  const stoneName = row.stoneName ?? '';
  const bag = row.bagWeightKg;
  const usualBag = typeof bag === 'number' && (BAG_WEIGHTS_KG as readonly number[]).includes(bag);
  return {
    productType,
    stoneCategory: oneOfOrEmpty(STONE_CATEGORIES, row.stoneCategory),
    stoneName,
    brand: row.brand ?? '',
    baseColour: savedColour || (stoneName.trim().length >= 3 ? (colourFromName(stoneName) ?? '') : ''),
    secondaryColour: colourOrEmpty(row.secondaryColour),
    title: row.title ?? '',
    description: row.description ?? '',
    // Chips / powder / pebbles have no finish of their own — the API derives the stored one from the surface.
    finish: PRODUCT_RULES[productType].finish ? oneOfOrEmpty(STONE_FINISHES, row.finish) : '',
    surface: oneOfOrEmpty(CHIP_SURFACES, row.surface),
    originType: oneOf(ORIGIN_TYPES, row.originType, 'local'),
    originCountry: row.originCountry ?? '',
    originCity: row.originCity ?? '',
    applications: [...(row.applications ?? [])],
    sizeRangesMm: SIZE_RANGES_MM.filter((s) => (row.sizeRangesMm ?? []).includes(s)),
    thicknessMm: numText(row.thicknessMm),
    sizeDescription: row.sizeDescription ?? '',
    priceType: oneOf(PRICE_TYPES, row.priceType, 'fixed'),
    priceAmount: numText(row.priceAmount),
    priceUnit: oneOf(ALL_PRICE_UNITS, row.priceUnit, PRODUCT_RULES[productType].units[0]!),
    bagChoice: bag && !usualBag ? 'other' : usualBag ? (String(bag) as BagChoice) : DEFAULT_BAG,
    bagOther: bag && !usualBag ? String(bag) : '',
    availableQuantity: row.availableQuantity ?? '',
    city: row.city ?? '',
    touched: { colour: !!savedColour, unit: true, uses: true },
  };
};

/* ───────── Edits that carry a rule (the web form's handlers and effects) ───────── */

const suggestedUses = (category: string, t: ProductType | ''): string[] => (!t || PRODUCT_RULES[t].uses === 'stone' ? [...(APPLICATION_SUGGESTIONS[category] ?? [])] : []);

/** Product type picked: its own price unit unless the seller chose one that still fits; uses the type does not offer are dropped. */
export const withProductType = (form: ListingForm, t: ProductType): ListingForm => {
  const units = PRODUCT_RULES[t].units;
  return {
    ...form,
    productType: t,
    priceUnit: form.touched.unit && units.includes(form.priceUnit) ? form.priceUnit : units[0]!,
    applications: form.touched.uses ? form.applications.filter((a) => usesFor(t).includes(a)) : suggestedUses(form.stoneCategory, t),
  };
};

/** Stone type picked: the "suitable for" chips are pre-ticked for it until the seller touches them. */
export const withCategory = (form: ListingForm, category: StoneCategory): ListingForm => ({
  ...form,
  stoneCategory: category,
  applications: form.touched.uses ? form.applications : suggestedUses(category, form.productType),
});

/** Stone name typed: the colour follows the colour word in the name until the seller picks one. */
export const withStoneName = (form: ListingForm, name: string): ListingForm => ({
  ...form,
  stoneName: name,
  baseColour: form.touched.colour || name.trim().length < 3 ? form.baseColour : (colourFromName(name.trim()) ?? ''),
});

/**
 * The stone hub's colour arrived (`GET /api/stones/colour-of`): it wins over the
 * name's colour word — unless the seller picked a colour or typed on meanwhile.
 */
export const withHubColour = (form: ListingForm, forName: string, colour: string | null): ListingForm =>
  form.touched.colour || form.stoneName.trim() !== forName || !colour || !isStoneColour(colour) ? form : { ...form, baseColour: colour };

/** The seller picked the colour — auto-fill stops. */
export const withColour = (form: ListingForm, colour: StoneColour | ''): ListingForm => ({ ...form, baseColour: colour, touched: { ...form.touched, colour: true } });

export const withPriceUnit = (form: ListingForm, unit: AnyPriceUnit): ListingForm => ({ ...form, priceUnit: unit, touched: { ...form.touched, unit: true } });

export const withApplications = (form: ListingForm, applications: string[]): ListingForm => ({ ...form, applications, touched: { ...form.touched, uses: true } });

/* ───────── Validation ───────── */

const perBag = (form: Pick<ListingForm, 'priceType' | 'priceUnit'>): boolean => form.priceType !== 'on_request' && form.priceUnit === 'per_bag';

/** The bag weight in kg; null when it is not a whole number. */
export const bagWeightOf = (form: Pick<ListingForm, 'bagChoice' | 'bagOther'>): number | null => toInt(form.bagChoice === 'other' ? form.bagOther : form.bagChoice);

const tooLong = (text: string, label: string, max: number): string | null => (text.trim().length > max ? `${label} is too long (max ${max}).` : null);

/**
 * Field errors; empty = the API will take the payload. The messages of the web
 * form are kept word for word; the length and range ones mirror the API.
 */
export const validate = (form: ListingForm): ListingErrors => {
  const e: ListingErrors = {};
  const put = (key: ListingField, message: string | null | false) => {
    if (message && !e[key]) e[key] = message;
  };
  const rules = rulesOf(form);
  if (!form.productType || !rules) {
    put('productType', 'Choose what you are selling.');
    return e;
  }
  const L = FIELD_LIMITS;

  put('stoneCategory', !form.stoneCategory && 'Select a stone type');
  put('stoneName', rules.stoneName === 'required' && !form.stoneName.trim() && 'Stone name is required');
  put('stoneName', tooLong(form.stoneName, 'Stone name', L.stoneName));
  if (brandVisible(form)) put('brand', tooLong(form.brand, 'Brand', L.brand));
  put('baseColour', rules.colour === 'required' && !form.baseColour && 'Choose a colour.');

  put('title', !form.title.trim() && 'Title is required');
  put('title', tooLong(form.title, 'Title', L.title));
  put('description', tooLong(form.description, 'Description', L.description));
  put('finish', rules.finish && !form.finish && 'Select a finish');
  put('surface', rules.surface && !form.surface && 'Choose polished or unpolished.');
  // The origin line shows for everything but loose material; both fields are capped alike.
  if (form.originType === 'imported') put('originCountry', tooLong(form.originCountry, 'Country', L.originCity));
  else put('originCity', tooLong(form.originCity, 'Quarry region', L.originCity));
  put('sizeRangesMm', rules.sizeRanges && !form.sizeRangesMm.length && 'Choose at least one size range.');
  if (rules.thickness && form.thicknessMm.trim()) {
    const mm = toInt(form.thicknessMm);
    put('thicknessMm', (mm === null || mm < 1) && 'Enter a valid thickness');
    put('thicknessMm', mm !== null && mm > L.thicknessMmMax && `Thickness must be at most ${L.thicknessMmMax} mm.`);
  }
  if (rules.size) put('sizeDescription', tooLong(form.sizeDescription, 'Size', L.sizeDescription));

  if (form.priceType !== 'on_request') {
    if (!form.priceAmount.trim()) put('priceAmount', 'Price is required');
    else {
      const amount = toInt(form.priceAmount);
      put('priceAmount', (amount === null || amount < 1) && 'Enter a valid price');
    }
    put('priceUnit', !rules.units.includes(form.priceUnit) && 'Choose a price unit.');
    if (perBag(form)) {
      const w = bagWeightOf(form);
      put('bagWeightKg', (w === null || w < 1 || w > BAG_WEIGHT_MAX_KG) && `Bag weight must be 1–${BAG_WEIGHT_MAX_KG} kg.`);
    }
  }
  put('availableQuantity', tooLong(form.availableQuantity, 'Available quantity', L.availableQuantity));
  put('city', !form.city.trim() && 'City is required');
  put('city', tooLong(form.city, 'City', L.city));
  return e;
};

const failing = (errors: ListingErrors): ListingField[] => FIELD_ORDER.filter((f) => !!errors[f]);

/** The first problem in form order (earliest step first), with the step it sits on. */
export const firstProblem = (errors: ListingErrors): { field: ListingField; step: ListingStep; message: string } | null => {
  const fields = failing(errors);
  const step = firstStepWithError(fields);
  if (!step) return null;
  const field = firstErrorOnStep(step, fields, FIELD_ORDER) as ListingField | null;
  return field ? { field, step, message: errors[field] ?? '' } : null;
};

export const firstError = (errors: ListingErrors): string | null => firstProblem(errors)?.message ?? null;

/** The steps that hold a problem, in step order. */
export const stepsWithErrors = (errors: ListingErrors): ListingStep[] => {
  const steps = new Set(failing(errors).map(stepOfField));
  return LISTING_STEPS.filter((s) => steps.has(s));
};

/* ───────── Payload ───────── */

/**
 * The API body — the web form's `buildPayload`, key for key. Fields the product
 * type has no use for are left out (the API clears them from the type); a
 * `null` clears a saved value. Call after `validate` found nothing.
 */
export const payloadOf = (form: ListingForm): ListingPayload => {
  const t = isProductType(form.productType) ? form.productType : 'slab';
  const rules = PRODUCT_RULES[t];
  const onRequest = form.priceType === 'on_request';
  const out: ListingPayload = {
    productType: t,
    form: formForProductType(t),
    title: form.title.trim(),
    description: form.description.trim() || null,
    stoneCategory: form.stoneCategory || 'other',
    stoneName: form.stoneName.trim(),
    brand: (brandVisible(form) && form.brand.trim()) || null,
    baseColour: form.baseColour || null,
    secondaryColour: form.secondaryColour || null,
    originType: form.originType,
    originCountry: form.originType === 'imported' ? form.originCountry.trim() || null : null,
    originCity: form.originType === 'local' ? form.originCity.trim() || null : null,
    applications: form.applications.filter((a) => usesFor(t).includes(a)),
    priceType: form.priceType,
    city: form.city.trim(),
  };
  if (rules.finish && form.finish) out.finish = form.finish;
  if (rules.surface && form.surface) out.surface = form.surface;
  if (rules.sizeRanges) out.sizeRangesMm = SIZE_RANGES_MM.filter((s) => form.sizeRangesMm.includes(s));
  if (!onRequest) {
    const amount = toInt(form.priceAmount);
    if (amount !== null) out.priceAmount = amount;
    out.priceUnit = form.priceUnit;
    const bag = bagWeightOf(form);
    if (form.priceUnit === 'per_bag' && bag !== null) out.bagWeightKg = bag;
  }
  const thickness = toInt(form.thicknessMm);
  if (rules.thickness && thickness !== null) out.thicknessMm = thickness;
  if (rules.size && form.sizeDescription.trim()) out.sizeDescription = form.sizeDescription.trim();
  if (form.availableQuantity.trim()) out.availableQuantity = form.availableQuantity.trim();
  return out;
};

/** What buyers will read as the price — for the preview line under the amount (pass it to `formatListingPrice`). */
export const pricePreviewOf = (form: ListingForm): { priceType: StonePriceType; priceAmount: number | null; priceUnit: AnyPriceUnit | null; bagWeightKg: number | null } => {
  const onRequest = form.priceType === 'on_request';
  return {
    priceType: form.priceType,
    priceAmount: onRequest ? null : toInt(form.priceAmount),
    priceUnit: onRequest ? null : form.priceUnit,
    bagWeightKg: perBag(form) ? bagWeightOf(form) : null,
  };
};

/** Same listing? The `touched` marks are not part of it. */
export const sameForm = (a: ListingForm, b: ListingForm): boolean => JSON.stringify({ ...a, touched: null }) === JSON.stringify({ ...b, touched: null });

export const isLoose = (form: Pick<ListingForm, 'productType'>): boolean => isLooseProduct(form.productType);

/* ───────── Status rules (listings.controller.ts) ───────── */

/** A seller's save of a live OR a rejected listing puts it back in review (`updateListing`). */
export const saveSendsToReview = (status: string | null | undefined): boolean => status === 'active' || status === 'rejected';

/**
 * "Submit for review" is offered on a draft and on a rejected listing. The API
 * also takes a `pending_review` row (the save before Submit already moved it).
 */
export const canSubmit = (status: string | null | undefined): boolean => !status || status === 'draft' || status === 'rejected';

/**
 * What the seller may do with a listing in each status — the buttons of the web
 * list (`dashboard/page.tsx`). The API has no status rule for archive / sold and
 * refuses a delete only when the listing has inquiries or orders (it says so).
 */
export const actionsFor = (status: string): ListingOp[] => {
  const ops: ListingOp[] = [];
  if (status === 'draft' || status === 'rejected') ops.push('submit');
  if (status === 'active') ops.push('sold');
  if (status !== 'archived' && status !== 'sold') ops.push('archive');
  if (status === 'archived' || status === 'sold') ops.push('unarchive');
  ops.push('delete');
  return ops;
};

/** The reason of a video that failed to encode (stone rows carry no reason of their own). */
export const failedVideoReason = (media: readonly { type: string; processingStatus?: string | null; failureReason?: string | null }[] | null | undefined): string | null => {
  const videos = (media ?? []).filter((m) => m.type === 'video');
  const failed = videos.find((m) => m.processingStatus === 'failed');
  if (!failed || videos.some((m) => m.processingStatus !== 'failed')) return null;
  return failed.failureReason ?? 'Video failed to process — remove it and upload again.';
};
