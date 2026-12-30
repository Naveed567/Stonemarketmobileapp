/**
 * Machinery form ↔ API body. Pure (no React / RN imports); tested in
 * model.test.ts. Fields, defaults and messages follow the seller web form
 * (`apps/seller-ui/src/app/(routes)/dashboard/machinery/new/page.tsx`); the
 * ranges are the API's (`machineryBody` + `assertComplete` in
 * `apps/api/src/modules/machinery/machinery.controller.ts`).
 */
import {
  MACHINERY_CATEGORIES,
  MACHINERY_CATEGORY_LABELS,
  MACHINERY_CONDITIONS,
  MACHINERY_CURRENCIES,
  MACHINERY_LIMITS,
  MACHINERY_SHIPPING_NOTE_MAX,
  formatMachineryPrice,
  machineTypeChoices,
  typeBelongsToCategory,
  type MachineryCategory,
  type MachineryCondition,
  type MachineryCurrency,
} from '@shared/machinery-schema';

import type { MachineryRow, MachineryStatus } from './types';

export interface MachineryForm {
  title: string;
  category: MachineryCategory;
  /** '' = not specified. */
  machineType: string;
  condition: MachineryCondition;
  make: string;
  model: string;
  year: string;
  hoursRun: string;
  maxCutWidthInch: string;
  powerKw: string;
  location: string;
  currency: MachineryCurrency;
  /** '' = "Price on inquiry". */
  priceAmount: string;
  shippingNote: string;
  includesParts: boolean;
  description: string;
}

export type MachineryErrors = Partial<Record<keyof MachineryForm, string>>;

/** Limits the API enforces that are not in the shared schema (`machineryBody`). */
export const MACHINERY_RANGES = {
  makeMax: 80,
  modelMax: 80,
  locationMax: 80,
  yearMin: 1950,
  hoursRunMax: 500_000,
  maxCutWidthMin: 1,
  maxCutWidthMax: 1000,
  powerKwMax: 5000,
} as const;

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === 'string' && (list as readonly string[]).includes(value);

const currencyOf = (value: string | null | undefined): MachineryCurrency => (isOneOf(MACHINERY_CURRENCIES, value) ? value : 'PKR');

/** A new machine: the web form's defaults; the currency follows the seller profile. */
export const emptyForm = (profile?: { currency?: string | null } | null): MachineryForm => ({
  title: '',
  category: 'cutting',
  machineType: '',
  condition: 'used',
  make: '',
  model: '',
  year: '',
  hoursRun: '',
  maxCutWidthInch: '',
  powerKw: '',
  location: '',
  currency: currencyOf(profile?.currency),
  priceAmount: '',
  shippingNote: '',
  includesParts: false,
  description: '',
});

const text = (n: number | null | undefined): string => (typeof n === 'number' && Number.isFinite(n) ? String(n) : '');

export const formFromRow = (row: Partial<MachineryRow>): MachineryForm => ({
  title: row.title ?? '',
  category: isOneOf(MACHINERY_CATEGORIES, row.category) ? row.category : 'cutting',
  machineType: row.machineType ?? '',
  condition: isOneOf(MACHINERY_CONDITIONS, row.condition) ? row.condition : 'used',
  make: row.make ?? '',
  model: row.model ?? '',
  year: text(row.year),
  hoursRun: text(row.hoursRun),
  maxCutWidthInch: text(row.maxCutWidthInch),
  powerKw: text(row.powerKw),
  location: row.location ?? '',
  currency: currencyOf(row.currency),
  priceAmount: text(row.priceAmount),
  shippingNote: row.shippingNote ?? '',
  includesParts: !!row.includesParts,
  description: row.description ?? '',
});

const clean = (value: string): string => value.replace(/[,\s]/g, '');
/** Whole number typed in a field: null when empty, NaN when it is not one. */
const wholeOf = (value: string): number | null => {
  const v = clean(value);
  if (!v) return null;
  return /^\d+$/.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : Number.NaN;
};
const decimalOf = (value: string): number | null => {
  const v = clean(value);
  if (!v) return null;
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : Number.NaN;
};
const bad = (n: number | null): n is number => n !== null && Number.isNaN(n);

/** Changing the category clears the machine type — a type belongs to one category. */
export const withCategory = (form: MachineryForm, category: MachineryCategory): MachineryForm =>
  category === form.category ? form : { ...form, category, machineType: '' };

/** "Machine type" options: legacy consumable types only when the form already holds one. */
export const typeOptions = (form: Pick<MachineryForm, 'category' | 'machineType'>): { value: string; label: string }[] =>
  machineTypeChoices(form.category, form.machineType || null).map((t) => ({ value: t.slug, label: t.label }));

export const categoryOptions = MACHINERY_CATEGORIES.map((c) => ({ value: c, label: MACHINERY_CATEGORY_LABELS[c] }));
export const conditionOptions = MACHINERY_CONDITIONS.map((c) => ({ value: c, label: c === 'new' ? 'New' : 'Used' }));
/** The web form's currency labels. */
export const currencyOptions = MACHINERY_CURRENCIES.map((c) => ({ value: c, label: c === 'USD' ? 'US$' : 'Rs' }));

/** Field errors; empty object = ready to save. `thisYear` is passed in tests. */
export const validate = (form: MachineryForm, thisYear: number = new Date().getFullYear()): MachineryErrors => {
  const e: MachineryErrors = {};
  const used = form.condition === 'used';
  const R = MACHINERY_RANGES;

  if (!form.title.trim()) e.title = 'Title is required.';
  else if (form.title.trim().length > MACHINERY_LIMITS.titleMax) e.title = `Keep the title under ${MACHINERY_LIMITS.titleMax} characters.`;

  if (!isOneOf(MACHINERY_CATEGORIES, form.category)) e.category = 'Choose a category.';
  if (!isOneOf(MACHINERY_CONDITIONS, form.condition)) e.condition = 'Choose new or used.';
  if (form.machineType && !typeBelongsToCategory(form.machineType, form.category)) e.machineType = 'Machine type does not belong to the selected category.';

  if (form.make.trim().length > R.makeMax) e.make = `Keep the make under ${R.makeMax} characters.`;
  if (form.model.trim().length > R.modelMax) e.model = `Keep the model under ${R.modelMax} characters.`;

  const year = wholeOf(form.year);
  if (year === null) {
    if (used) e.year = 'Year is required for a used machine.';
  } else if (bad(year) || year < R.yearMin || year > thisYear + 1) e.year = `Enter a year between ${R.yearMin} and ${thisYear + 1}.`;

  const hours = wholeOf(form.hoursRun);
  if (hours === null) {
    if (used) e.hoursRun = 'Hours run is required for a used machine.';
  } else if (bad(hours) || hours > R.hoursRunMax) e.hoursRun = `Enter whole hours, up to ${R.hoursRunMax.toLocaleString('en-US')}.`;

  const width = wholeOf(form.maxCutWidthInch);
  if (width !== null && (bad(width) || width < R.maxCutWidthMin || width > R.maxCutWidthMax)) e.maxCutWidthInch = `Enter whole inches between ${R.maxCutWidthMin} and ${R.maxCutWidthMax}.`;

  const kw = decimalOf(form.powerKw);
  if (kw !== null && (bad(kw) || kw <= 0 || kw > R.powerKwMax)) e.powerKw = `Enter the power in kW (up to ${R.powerKwMax}).`;

  if (!form.location.trim()) e.location = 'Location (city) is required.';
  else if (form.location.trim().length > R.locationMax) e.location = `Keep the location under ${R.locationMax} characters.`;

  if (!isOneOf(MACHINERY_CURRENCIES, form.currency)) e.currency = 'Choose a currency.';
  const price = wholeOf(form.priceAmount);
  if (price !== null && (bad(price) || price < 1)) e.priceAmount = 'Enter a whole amount, or leave it empty for “price on inquiry”.';

  if (form.shippingNote.trim().length > MACHINERY_SHIPPING_NOTE_MAX) e.shippingNote = `Keep the note under ${MACHINERY_SHIPPING_NOTE_MAX} characters.`;
  if (form.description.trim().length > MACHINERY_LIMITS.descriptionMax) e.description = `Keep the description under ${MACHINERY_LIMITS.descriptionMax} characters.`;
  return e;
};

export interface MachineryPayload {
  title: string;
  category: MachineryCategory;
  make: string | null;
  model: string | null;
  year: number | null;
  condition: MachineryCondition;
  hoursRun: number | null;
  maxCutWidthInch: number | null;
  powerKw: number | null;
  includesParts: boolean;
  location: string;
  description: string | null;
  priceAmount: number | null;
  machineType: string | null;
  currency: MachineryCurrency;
  shippingNote: string | null;
}

const numOrNull = (n: number | null): number | null => (n === null || Number.isNaN(n) ? null : n);

/** The body of `POST /api/machinery` and `PUT /api/machinery/:id` — the web form's `payload()`; null clears a field. */
export const payloadOf = (form: MachineryForm): MachineryPayload => ({
  title: form.title.trim(),
  category: form.category,
  make: form.make.trim() || null,
  model: form.model.trim() || null,
  year: numOrNull(wholeOf(form.year)),
  condition: form.condition,
  hoursRun: numOrNull(wholeOf(form.hoursRun)),
  maxCutWidthInch: numOrNull(wholeOf(form.maxCutWidthInch)),
  powerKw: numOrNull(decimalOf(form.powerKw)),
  includesParts: form.includesParts,
  location: form.location.trim(),
  description: form.description.trim() || null,
  priceAmount: numOrNull(wholeOf(form.priceAmount)),
  machineType: form.machineType || null,
  currency: form.currency,
  shippingNote: form.shippingNote.trim() || null,
});

/** "Rs 2,500,000" / "US$ 18,000" / "Price on inquiry" — the shared formatter. */
export const priceText = (row: { priceAmount?: number | null; currency?: string | null }): string => formatMachineryPrice(row.priceAmount, row.currency);
export const formPriceText = (form: MachineryForm): string => formatMachineryPrice(numOrNull(wholeOf(form.priceAmount)), form.currency);

/* ---------------- Status behaviour (what the API does per status) ---------------- */

/** `PUT /api/machinery/:id` moves a live or rejected machine to `pending_review` (and clears the reason). */
export const saveSendsToReview = (status: MachineryStatus | null | undefined): boolean => status === 'active' || status === 'rejected';
/** `POST /api/machinery/:id/submit` accepts only these. */
export const canSubmit = (status: MachineryStatus | null | undefined): boolean => !status || status === 'draft' || status === 'rejected';

/** Tabs of "My machines" — the web page's status chips. "Paused" = archived by StoneMarket (a seller cannot archive). */
export const MACHINERY_TABS = [
  { key: 'all', label: 'All', status: null },
  { key: 'active', label: 'Live', status: 'active' },
  { key: 'pending_review', label: 'Pending', status: 'pending_review' },
  { key: 'draft', label: 'Drafts', status: 'draft' },
  { key: 'rejected', label: 'Rejected', status: 'rejected' },
  { key: 'archived', label: 'Paused', status: 'archived' },
] as const;
export type MachineryTabKey = (typeof MACHINERY_TABS)[number]['key'];

export const inTab = (status: string, tab: MachineryTabKey): boolean => tab === 'all' || status === tab;
export const countByTab = (rows: readonly { status: string }[]): Record<MachineryTabKey, number> => {
  const out: Record<MachineryTabKey, number> = { all: rows.length, active: 0, pending_review: 0, draft: 0, rejected: 0, archived: 0 };
  for (const row of rows) if (row.status in out && row.status !== 'all') out[row.status as MachineryTabKey] += 1;
  return out;
};

/** First failed-video reason on a machine (e.g. over the 10-minute limit) — shown on its row, like the web list. */
export const failedVideoReason = (row: Pick<MachineryRow, 'media'>): string | null => {
  const failed = row.media?.find((m) => m.type === 'video' && m.processingStatus === 'failed');
  return failed ? failed.failureReason ?? 'Video failed to process — remove it and upload again.' : null;
};
