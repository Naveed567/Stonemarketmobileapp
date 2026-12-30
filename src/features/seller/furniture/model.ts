/**
 * Furniture & decor form — pure (tested in model.test.ts). Field for field the
 * seller web form (`apps/seller-ui/…/dashboard/furniture/new/page.tsx`); the
 * rules are the API's (`furnitureBody` + `assertComplete` in
 * furniture.controller.ts) so a form that validates here is accepted there.
 */
import { FURNITURE_CATEGORIES, FURNITURE_FINISHES, FURNITURE_LIMITS, FURNITURE_ORIGIN_TYPES, FURNITURE_PRICE_TYPES, type FurnitureCategory } from '@shared/furniture-schema';

import { numText, textOrNull, toInt } from '../kit/format';
import type { FurnitureBase, FurnitureFinish, FurnitureOrigin, FurniturePayload, FurniturePriceType, FurnitureOp } from './types';

export interface FurnitureForm {
  title: string;
  category: FurnitureCategory;
  stoneUsed: string;
  description: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  weightKg: string;
  finish: FurnitureFinish | '';
  colour: string;
  priceType: FurniturePriceType;
  priceAmount: string;
  quantity: string;
  madeToOrder: boolean;
  leadTimeDays: string;
  isSample: boolean;
  originType: FurnitureOrigin;
  city: string;
}

export type FurnitureErrors = Partial<Record<keyof FurnitureForm, string>>;

/** Free-text city, as the API caps it (`str(body, "city", { max: 80 })`). */
export const FURNITURE_CITY_MAX = 80;

/** Labels of the price select on the web form (they live in the page, not in `pakages/`). */
export const FURNITURE_PRICE_TYPE_LABELS: Record<FurniturePriceType, string> = {
  fixed: 'Fixed price per piece',
  negotiable: 'Per piece, negotiable',
  on_request: 'Price on inquiry',
};

/** A new piece: the web form's defaults; the city starts as the seller's own. */
export const emptyForm = (profile?: { city?: string | null } | null): FurnitureForm => ({
  title: '',
  category: 'dining_table',
  stoneUsed: '',
  description: '',
  lengthCm: '',
  widthCm: '',
  heightCm: '',
  weightKg: '',
  finish: '',
  colour: '',
  priceType: 'fixed',
  priceAmount: '',
  quantity: '1',
  madeToOrder: false,
  leadTimeDays: '',
  isSample: false,
  originType: 'local',
  city: profile?.city?.trim() ?? '',
});

const oneOf = <T extends string>(list: readonly T[], value: unknown, fallback: T): T => (list.includes(value as T) ? (value as T) : fallback);

export const formFromRow = (row: Partial<FurnitureBase>): FurnitureForm => ({
  title: row.title ?? '',
  category: oneOf(FURNITURE_CATEGORIES, row.category, 'dining_table'),
  stoneUsed: row.stoneUsed ?? '',
  description: row.description ?? '',
  lengthCm: numText(row.lengthCm),
  widthCm: numText(row.widthCm),
  heightCm: numText(row.heightCm),
  weightKg: numText(row.weightKg),
  finish: FURNITURE_FINISHES.includes(row.finish as FurnitureFinish) ? (row.finish as FurnitureFinish) : '',
  colour: row.colour ?? '',
  priceType: oneOf(FURNITURE_PRICE_TYPES, row.priceType, 'fixed'),
  priceAmount: numText(row.priceAmount),
  quantity: row.quantity != null ? String(row.quantity) : '1',
  madeToOrder: !!row.madeToOrder,
  leadTimeDays: numText(row.leadTimeDays),
  isSample: !!row.isSample,
  originType: oneOf(FURNITURE_ORIGIN_TYPES, row.originType, 'local'),
  city: row.city ?? '',
});

/** An optional whole number between min and max; the message when it is not. */
const wholeProblem = (text: string, label: string, min: number, max?: number): string | null => {
  if (!text.trim()) return null;
  const n = toInt(text);
  if (n === null) return `${label} must be a whole number.`;
  if (n < min) return `${label} must be at least ${min}.`;
  if (max !== undefined && n > max) return `${label} must be at most ${max.toLocaleString('en-US')}.`;
  return null;
};

/**
 * Field errors; empty = the API will take the payload. The five messages of
 * the web form are kept word for word; the rest mirror the API's rules.
 */
export const validate = (form: FurnitureForm): FurnitureErrors => {
  const e: FurnitureErrors = {};
  const put = (key: keyof FurnitureForm, message: string | null) => {
    if (message && !e[key]) e[key] = message;
  };
  const L = FURNITURE_LIMITS;

  if (!form.title.trim()) put('title', 'Title is required.');
  else if (form.title.trim().length > L.titleMax) put('title', `Title is too long (max ${L.titleMax}).`);
  if (!FURNITURE_CATEGORIES.includes(form.category)) put('category', 'Choose a category.');
  if (!form.stoneUsed.trim()) put('stoneUsed', 'Stone used is required.');
  else if (form.stoneUsed.trim().length > L.stoneUsedMax) put('stoneUsed', `Stone used is too long (max ${L.stoneUsedMax}).`);
  if (!form.city.trim()) put('city', 'City is required.');
  else if (form.city.trim().length > FURNITURE_CITY_MAX) put('city', `City is too long (max ${FURNITURE_CITY_MAX}).`);
  if (form.colour.trim().length > L.colourMax) put('colour', `Colour is too long (max ${L.colourMax}).`);
  if (form.description.trim().length > L.descriptionMax) put('description', `Description is too long (max ${L.descriptionMax}).`);

  put('lengthCm', wholeProblem(form.lengthCm, 'Length', 1, L.maxDimensionCm));
  put('widthCm', wholeProblem(form.widthCm, 'Width', 1, L.maxDimensionCm));
  put('heightCm', wholeProblem(form.heightCm, 'Height', 1, L.maxDimensionCm));
  put('weightKg', wholeProblem(form.weightKg, 'Weight', 1, L.maxWeightKg));

  if (form.priceType !== 'on_request') {
    if (!form.priceAmount.trim()) put('priceAmount', 'Enter a price per piece, or choose price on inquiry.');
    else put('priceAmount', wholeProblem(form.priceAmount, 'Price', 1));
  }

  put('quantity', wholeProblem(form.quantity, 'Pieces in stock', 0, L.maxQuantity));
  if (!e.quantity && !form.madeToOrder && !form.isSample && (toInt(form.quantity) ?? 0) < 1)
    put('quantity', 'Quantity in stock must be at least 1, or mark the piece made to order.');

  if (form.madeToOrder) {
    if (!form.leadTimeDays.trim()) put('leadTimeDays', 'Lead time (days) is required for made-to-order pieces.');
    else put('leadTimeDays', wholeProblem(form.leadTimeDays, 'Lead time', 1, L.maxLeadTimeDays));
  }
  return e;
};

export const firstError = (errors: FurnitureErrors): string | null => Object.values(errors)[0] ?? null;

/** The API body — the web form's `payload()`: on-request clears the price, not made-to-order clears the lead time. */
export const payloadOf = (form: FurnitureForm): FurniturePayload => ({
  title: form.title.trim(),
  category: form.category,
  stoneUsed: form.stoneUsed.trim(),
  description: textOrNull(form.description),
  lengthCm: toInt(form.lengthCm),
  widthCm: toInt(form.widthCm),
  heightCm: toInt(form.heightCm),
  weightKg: toInt(form.weightKg),
  finish: form.finish || null,
  colour: textOrNull(form.colour),
  priceType: form.priceType,
  priceAmount: form.priceType === 'on_request' ? null : toInt(form.priceAmount),
  quantity: toInt(form.quantity) ?? 0,
  madeToOrder: form.madeToOrder,
  leadTimeDays: form.madeToOrder ? toInt(form.leadTimeDays) : null,
  isSample: form.isSample,
  originType: form.originType,
  city: form.city.trim(),
});

export const sameForm = (a: FurnitureForm, b: FurnitureForm): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * A seller's save of a live OR a rejected piece puts it back in review
 * (`updateFurniture`: `["active", "rejected"]` → `pending_review`).
 */
export const saveSendsToReview = (status: string | null | undefined): boolean => status === 'active' || status === 'rejected';

/** "Submit for review" is offered on a draft and on a rejected piece (`submitFurniture`). */
export const canSubmit = (status: string | null | undefined): boolean => !status || status === 'draft' || status === 'rejected';

/**
 * What the seller may do with a piece in each status — the controller's
 * `setOwnStatus` lists; delete has no status rule (it is refused only when
 * the piece has orders, and the API says so).
 */
export const actionsFor = (status: string): FurnitureOp[] => {
  const ops: FurnitureOp[] = [];
  if (status === 'draft' || status === 'rejected') ops.push('submit');
  if (status === 'active') ops.push('sold');
  if (['draft', 'pending_review', 'approved_pending_encode', 'active', 'rejected'].includes(status)) ops.push('archive');
  if (status === 'archived' || status === 'sold') ops.push('unarchive');
  ops.push('delete');
  return ops;
};

/** The reason of a video the API refused (too long, never arrived, failed to encode). */
export const failedVideoReason = (media: readonly { type: string; processingStatus?: string | null; failureReason?: string | null }[] | null | undefined): string | null => {
  const failed = (media ?? []).find((m) => m.type === 'video' && m.processingStatus === 'failed');
  return failed ? (failed.failureReason ?? 'Video failed to process — remove it and upload again.') : null;
};
