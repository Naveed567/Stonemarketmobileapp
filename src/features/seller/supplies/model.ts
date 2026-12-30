/**
 * Supplies form ↔ API body. Pure (no React / RN imports); tested in
 * model.test.ts. Fields, defaults and messages follow the seller web form
 * (`apps/seller-ui/src/app/(routes)/dashboard/supplies/new/page.tsx`); the
 * CATEGORY drives the form through the shared rules (`SUPPLY_FORM_RULES`):
 * the price units offered (+ default), whether brand / model / made-in are
 * asked, the spec suggestions and the title example. The ranges are the API's
 * (`supplyBody`, `assertComplete`, `normalizeSupplySpecs`).
 *
 * Currency is not a choice — the API sets it from the seller profile (PKR for
 * a Pakistani seller, else the profile currency).
 */
import { COUNTRIES, COUNTRY_CODES } from '@shared/seller-schema';
import {
  SUPPLY_CATEGORIES,
  SUPPLY_CATEGORY_GROUP,
  SUPPLY_CATEGORY_LABELS,
  SUPPLY_CATEGORY_SINGULAR,
  SUPPLY_GROUP_LABELS,
  SUPPLY_LIMITS,
  SUPPLY_PRICE_UNITS,
  SUPPLY_PRICE_UNIT_LABELS,
  SUPPLY_SPEC_HINTS,
  SUPPLY_STOCK_LABELS,
  SUPPLY_STOCK_STATUSES,
  formatSupplyPrice,
  isSupplyCategory,
  publicSupplyPath,
  supplyCurrencyFor,
  supplyMoqLabel,
  type SupplyCategory,
  type SupplyCurrency,
  type SupplyPriceUnit,
  type SupplySpec,
  type SupplyStockStatus,
} from '@shared/supplies-schema';
import { supplyFormProblems, supplyFormRule, supplyUnitChoices, type SupplyFormRule } from '@shared/supplies-schema/form-rules';

import type { SupplyOp, SupplyRow, SupplyStatus } from './types';

export interface SupplyForm {
  /** '' until the seller picks one. */
  category: SupplyCategory | '';
  title: string;
  brand: string;
  model: string;
  /** ISO-2, '' = not specified. */
  madeIn: string;
  description: string;
  specs: SupplySpec[];
  priceOnRequest: boolean;
  priceAmount: string;
  priceUnit: SupplyPriceUnit;
  /** '' = no minimum order. */
  moq: string;
  stockStatus: SupplyStockStatus;
  city: string;
}

export type SupplyErrors = Partial<Record<keyof SupplyForm, string>>;

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === 'string' && (list as readonly string[]).includes(value);
const text = (n: number | null | undefined): string => (typeof n === 'number' && Number.isFinite(n) ? String(n) : '');

/** The listing currency — the API's rule, from the seller profile. */
export const currencyFor = (profile: { country?: string | null; currency?: string | null } | null | undefined): SupplyCurrency => supplyCurrencyFor(profile?.country, profile?.currency);

/** A new listing: the web form's defaults; the city starts at the seller's own city. */
export const emptyForm = (profile?: { city?: string | null } | null): SupplyForm => ({
  category: '',
  title: '',
  brand: '',
  model: '',
  madeIn: '',
  description: '',
  specs: [],
  priceOnRequest: false,
  priceAmount: '',
  priceUnit: 'per_piece',
  moq: '',
  stockStatus: 'in_stock',
  city: profile?.city ?? '',
});

export const formFromRow = (row: Partial<SupplyRow>): SupplyForm => ({
  category: isSupplyCategory(row.category) ? row.category : '',
  title: row.title ?? '',
  brand: row.brand ?? '',
  model: row.model ?? '',
  madeIn: (row.madeIn ?? '').toUpperCase(),
  description: row.description ?? '',
  specs: Array.isArray(row.specs) ? row.specs.map((s) => ({ key: s?.key ?? '', value: s?.value ?? '' })) : [],
  priceOnRequest: !!row.priceOnRequest,
  priceAmount: text(row.priceAmount),
  priceUnit: isOneOf(SUPPLY_PRICE_UNITS, row.priceUnit) ? row.priceUnit : 'per_piece',
  moq: text(row.moq),
  stockStatus: isOneOf(SUPPLY_STOCK_STATUSES, row.stockStatus) ? row.stockStatus : 'in_stock',
  city: row.city ?? '',
});

/* ---------------- What the category decides ---------------- */

/** The category's rule; null until a category is chosen (then every product field shows). */
export const ruleOf = (form: Pick<SupplyForm, 'category'>): SupplyFormRule | null => supplyFormRule(form.category);
export const showsField = (form: Pick<SupplyForm, 'category'>, field: 'brand' | 'model' | 'madeIn'): boolean => ruleOf(form)?.[field] !== 'hidden';
export const fieldRequired = (form: Pick<SupplyForm, 'category'>, field: 'brand' | 'model' | 'madeIn'): boolean => ruleOf(form)?.[field] === 'required';

/** The row as last saved: its unit stays selectable under its own category even if the rules no longer offer it. */
export interface SavedUnit {
  category: string;
  unit: string | null;
}
const savedUnitFor = (saved: SavedUnit | null | undefined, category: string): string | null => (saved && saved.category === category ? saved.unit : null);

/** "Sold" options for the form's category. */
export const unitOptions = (form: Pick<SupplyForm, 'category'>, saved?: SavedUnit | null): { value: SupplyPriceUnit; label: string }[] =>
  supplyUnitChoices(form.category, savedUnitFor(saved, form.category)).map((u) => ({ value: u, label: SUPPLY_PRICE_UNIT_LABELS[u] }));

/**
 * Picking a category: the unit becomes the category's own, unless the seller
 * already picked one (`unitTouched`) that the new category still offers.
 */
export const withCategory = (form: SupplyForm, category: SupplyCategory, opts: { unitTouched?: boolean; saved?: SavedUnit | null } = {}): SupplyForm => {
  if (category === form.category) return form;
  const rule = supplyFormRule(category);
  const choices = supplyUnitChoices(category, savedUnitFor(opts.saved, category));
  return { ...form, category, priceUnit: rule && (!opts.unitTouched || !choices.includes(form.priceUnit)) ? rule.defaultUnit : form.priceUnit };
};

/** Spec names suggested for the category that are not on the form yet. */
export const specHints = (form: Pick<SupplyForm, 'category' | 'specs'>): string[] => {
  const hints = ruleOf(form)?.specHints ?? (form.category ? SUPPLY_SPEC_HINTS[SUPPLY_CATEGORY_GROUP[form.category]] : []);
  return hints.filter((h) => !form.specs.some((s) => s.key.trim().toLowerCase() === h.toLowerCase()));
};
export const canAddSpec = (form: Pick<SupplyForm, 'specs'>): boolean => form.specs.length < SUPPLY_LIMITS.maxSpecs;
export const titleExample = (form: Pick<SupplyForm, 'category'>): string => ruleOf(form)?.titleExample ?? 'e.g. 350 mm diamond cutting blade for granite';

/** Categories for the picker, in the schema's order, with the group as the second line. */
export const categoryOptions = SUPPLY_CATEGORIES.map((c) => ({ value: c, label: SUPPLY_CATEGORY_LABELS[c], description: SUPPLY_GROUP_LABELS[SUPPLY_CATEGORY_GROUP[c]] }));
export const stockOptions = SUPPLY_STOCK_STATUSES.map((s) => ({ value: s, label: SUPPLY_STOCK_LABELS[s] }));
/** "Made in" options: not specified, then every country by name. */
export const madeInOptions: { value: string; label: string }[] = [
  { value: '', label: 'Not specified' },
  ...[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ value: c.code, label: c.name })),
];

/* ---------------- Validation ---------------- */

const clean = (value: string): string => value.replace(/[,\s]/g, '');
/** Whole number typed in a field: null when empty, NaN when it is not one. */
const wholeOf = (value: string): number | null => {
  const v = clean(value);
  if (!v) return null;
  return /^\d+$/.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : Number.NaN;
};
const numOrNull = (n: number | null): number | null => (n === null || Number.isNaN(n) ? null : n);
/** The web form's wording (`wholeProblem`). */
const wholeProblem = (value: string, label: string, min: number, max: number): string | null => {
  const n = wholeOf(value);
  if (n === null) return null;
  return Number.isNaN(n) || n < min || n > max ? `${label} must be a whole number, from ${min.toLocaleString('en-US')} to ${max.toLocaleString('en-US')}.` : null;
};

/** Field errors; empty object = ready to save. `currency` only words the price message. */
export const validate = (form: SupplyForm, currency: string = 'PKR'): SupplyErrors => {
  const L = SUPPLY_LIMITS;
  const e: SupplyErrors = { ...(supplyFormProblems(form) as SupplyErrors) };
  const add = (key: keyof SupplyForm, message: string | null | false) => {
    if (message && !e[key]) e[key] = message;
  };

  add('category', !!form.category && !isSupplyCategory(form.category) && 'Choose a category.');
  add('title', form.title.trim().length > L.titleMax && `Keep the title under ${L.titleMax} characters.`);

  if (showsField(form, 'brand')) {
    add('brand', fieldRequired(form, 'brand') && !form.brand.trim() && 'Enter the brand.');
    add('brand', form.brand.trim().length > L.brandMax && `Keep the brand under ${L.brandMax} characters.`);
  }
  if (showsField(form, 'model')) {
    add('model', fieldRequired(form, 'model') && !form.model.trim() && 'Enter the model / SKU.');
    add('model', form.model.trim().length > L.modelMax && `Keep the model under ${L.modelMax} characters.`);
  }
  if (showsField(form, 'madeIn')) {
    add('madeIn', fieldRequired(form, 'madeIn') && !form.madeIn && 'Where is it made?');
    add('madeIn', !!form.madeIn && !COUNTRY_CODES.includes(form.madeIn.toUpperCase()) && 'Made in must be a country (e.g. IT, CN, PK)');
  }

  add('description', form.description.trim().length > L.descriptionMax && `Keep the description under ${L.descriptionMax} characters.`);

  const rows = form.specs.map((s) => ({ key: s.key.trim(), value: s.value.trim() }));
  add('specs', rows.some((s) => !s.key !== !s.value) && 'Every spec row needs both a name and a value.');
  add('specs', rows.some((s) => s.key.length > L.specKeyMax) && `Spec names are at most ${L.specKeyMax} characters`);
  add('specs', rows.some((s) => s.value.length > L.specValueMax) && `Spec values are at most ${L.specValueMax} characters`);
  add('specs', specsOf(form).length > L.maxSpecs && `At most ${L.maxSpecs} spec rows`);

  if (!form.priceOnRequest) add('priceAmount', wholeProblem(form.priceAmount, `Price (${currency})`, 1, L.maxPrice));
  add('priceUnit', !isOneOf(SUPPLY_PRICE_UNITS, form.priceUnit) && 'Price per what?');
  add('moq', wholeProblem(form.moq, 'Minimum order', 1, L.maxMoq));
  add('stockStatus', !isOneOf(SUPPLY_STOCK_STATUSES, form.stockStatus) && 'Choose the stock status.');
  add('city', form.city.trim().length > L.cityMax && `Keep the city under ${L.cityMax} characters.`);
  return e;
};

/* ---------------- Payload ---------------- */

/** The spec rows that are sent: trimmed, complete rows only, the first of a repeated name (the API drops the rest). */
export const specsOf = (form: Pick<SupplyForm, 'specs'>): SupplySpec[] => {
  const seen = new Set<string>();
  const out: SupplySpec[] = [];
  for (const s of form.specs) {
    const key = s.key.trim();
    const value = s.value.trim();
    if (!key || !value || seen.has(key.toLowerCase())) continue;
    seen.add(key.toLowerCase());
    out.push({ key, value });
  }
  return out;
};

export interface SupplyPayload {
  title: string;
  category: SupplyCategory | '';
  description: string | null;
  specs: SupplySpec[];
  priceOnRequest: boolean;
  priceAmount: number | null;
  priceUnit: SupplyPriceUnit;
  moq: number | null;
  stockStatus: SupplyStockStatus;
  city: string;
  /** Left out while the category hides the field, so a value saved by an older form is kept. */
  brand?: string | null;
  model?: string | null;
  madeIn?: string | null;
}

/** The body of `POST /api/supplies` and `PUT /api/supplies/:id` — the web form's `payload()`; null clears a field. Currency is never sent. */
export const payloadOf = (form: SupplyForm): SupplyPayload => ({
  title: form.title.trim(),
  category: form.category,
  description: form.description.trim() || null,
  specs: specsOf(form),
  priceOnRequest: form.priceOnRequest,
  priceAmount: form.priceOnRequest ? null : numOrNull(wholeOf(form.priceAmount)),
  priceUnit: form.priceUnit,
  moq: numOrNull(wholeOf(form.moq)),
  stockStatus: form.stockStatus,
  city: form.city.trim(),
  ...(showsField(form, 'brand') ? { brand: form.brand.trim() || null } : {}),
  ...(showsField(form, 'model') ? { model: form.model.trim() || null } : {}),
  ...(showsField(form, 'madeIn') ? { madeIn: form.madeIn ? form.madeIn.toUpperCase() : null } : {}),
});

/* ---------------- Text ---------------- */

/** "Rs 4,500 / piece" / "US$ 12 / litre" / "Price on inquiry" — the API's label when it sent one, else the shared formatter. */
export const priceText = (row: Pick<SupplyRow, 'priceAmount' | 'currency' | 'priceUnit' | 'priceOnRequest'> & { priceLabel?: string }): string => row.priceLabel ?? formatSupplyPrice(row);
export const formPriceText = (form: SupplyForm, currency: string): string => {
  const p = payloadOf(form);
  return formatSupplyPrice({ priceAmount: p.priceAmount, currency, priceUnit: p.priceUnit, priceOnRequest: p.priceOnRequest });
};
/** "Min. order 10 pieces" or null. */
export const formMoqText = (form: SupplyForm): string | null => supplyMoqLabel(numOrNull(wholeOf(form.moq)), form.priceUnit);

/** The web row's second line: category · brand model · city · ref. */
export const rowSubtitle = (row: Pick<SupplyRow, 'category' | 'brand' | 'model' | 'city' | 'refNumber'>): string =>
  [SUPPLY_CATEGORY_SINGULAR[row.category as SupplyCategory] ?? row.category, [row.brand, row.model].filter(Boolean).join(' '), row.city, row.refNumber].filter(Boolean).join(' · ');
/** "In stock · Min. order 10 pieces" */
export const stockLine = (row: Pick<SupplyRow, 'stockStatus' | 'moq' | 'priceUnit'>): string =>
  [SUPPLY_STOCK_LABELS[row.stockStatus as SupplyStockStatus] ?? row.stockStatus, supplyMoqLabel(row.moq, row.priceUnit)].filter(Boolean).join(' · ');

/** The public page on the buyer site: the API's `path` when it sent one, else the shared builder. */
export const publicPathOf = (row: Pick<SupplyRow, 'id' | 'title' | 'city' | 'sellerCountry' | 'path'>): string => row.path ?? publicSupplyPath(row);

/* ---------------- Status behaviour (what the API does per status) ---------------- */

/** `PUT /api/supplies/:id` moves a live or rejected listing to `pending_review` (and clears the reason). */
export const saveSendsToReview = (status: SupplyStatus | null | undefined): boolean => status === 'active' || status === 'rejected';
/** "Submit for review" is offered on these (the web list and form). */
export const canSubmit = (status: SupplyStatus | null | undefined): boolean => !status || status === 'draft' || status === 'rejected';

/**
 * Row actions per status — the web list's buttons. Archive: every status but
 * archived / sold (`archiveSupply`); restore: archived / sold → draft; delete
 * is offered on drafts (the API also refuses it once a buyer has asked).
 */
export const actionsFor = (status: SupplyStatus): SupplyOp[] => {
  const ops: SupplyOp[] = [];
  if (canSubmit(status)) ops.push('submit');
  if (status === 'archived' || status === 'sold') ops.push('unarchive');
  else ops.push('archive');
  if (status === 'draft') ops.push('delete');
  return ops;
};

/** Submit needs at least this many photos (`assertSubmittable`); a video is optional but must not be a failed one. */
export const NO_PHOTO = 'Add at least one photo before submitting';
export const FAILED_VIDEO = 'A video failed to process — remove it (the video is optional) or upload it again';
export const submitBlocker = (media: readonly { type: string; processingStatus?: string | null; autoGenerated?: boolean | null }[] | null | undefined): string | null => {
  const rows = media ?? [];
  if (rows.filter((m) => m.type === 'image').length < SUPPLY_LIMITS.minPhotos) return NO_PHOTO;
  if (rows.some((m) => m.type === 'video' && m.processingStatus === 'failed')) return FAILED_VIDEO;
  return null;
};

/** First failed-video reason on a listing (e.g. over the 2-minute limit) — shown on its row, like the web list. */
export const failedVideoReason = (row: Pick<SupplyRow, 'media'>): string | null => {
  const failed = row.media?.find((m) => m.type === 'video' && m.processingStatus === 'failed');
  return failed ? failed.failureReason ?? 'Video failed to process — remove it and upload again.' : null;
};
