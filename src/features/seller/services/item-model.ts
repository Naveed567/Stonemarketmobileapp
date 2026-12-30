/**
 * Portfolio item form ↔ `POST / PUT /api/fixers/me/items` — pure (tested in
 * item-model.test.ts). The web page is `dashboard/services/portfolio/new`;
 * limits are the API's `itemBody`.
 */
import { ITEM_STATUSES, subcategoriesFor, subcategoryKeys, subcategoryLabel, type ItemStatus } from '@shared/fixers-schema';

import { serviceFormRule } from '@shared/fixers-schema/form-rules';

import { textOrNull } from '../kit/format';
import type { StatusMeta } from '../kit/status';
import type { FixerItem, MyFixer } from './types';

export interface ItemForm {
  speciality: string;
  title: string;
  stoneUsed: string;
  city: string;
  description: string;
}
export type ItemErrors = Partial<Record<keyof ItemForm, string>>;

/** `itemBody` in fixers.controller.ts. */
export const ITEM_LIMITS = { titleMax: 120, stoneUsedMax: 80, cityMax: 60, descriptionMax: 1000 } as const;

/** A new item starts on the provider's first speciality (web), else the type's first category. */
export const emptyItemForm = (fixer: Pick<MyFixer, 'serviceType' | 'specialities'> | null): ItemForm => {
  const keys = fixer ? subcategoryKeys(fixer.serviceType) : [];
  const first = fixer?.specialities.find((k) => keys.includes(k)) ?? keys[0] ?? '';
  return { speciality: first, title: '', stoneUsed: '', city: '', description: '' };
};

export const itemFormFromRow = (row: FixerItem): ItemForm => ({
  speciality: row.speciality ?? '',
  title: row.title ?? '',
  stoneUsed: row.stoneUsed ?? '',
  city: row.city ?? '',
  description: row.description ?? '',
});

/** "Stone used" is asked unless the service type hides it (transport) — `SERVICE_FORM_RULES`, shared with the web form. */
export const showsStone = (serviceType: string | null | undefined): boolean => serviceFormRule(serviceType).itemStone !== 'hidden';
export const stoneRequired = (serviceType: string | null | undefined): boolean => serviceFormRule(serviceType).itemStone === 'required';
export const itemTitleExample = (serviceType: string | null | undefined): string => serviceFormRule(serviceType).itemTitleExample;

export const validateItem = (form: ItemForm, serviceType: string): ItemErrors => {
  const e: ItemErrors = {};
  if (!form.title.trim()) e.title = 'Give the item a title.';
  else if (form.title.trim().length > ITEM_LIMITS.titleMax) e.title = `Keep the title under ${ITEM_LIMITS.titleMax} characters.`;
  if (!form.speciality || !subcategoryKeys(serviceType).includes(form.speciality)) e.speciality = 'Choose a category.';
  if (showsStone(serviceType)) {
    if (stoneRequired(serviceType) && !form.stoneUsed.trim()) e.stoneUsed = 'Enter the stone used.';
    else if (form.stoneUsed.trim().length > ITEM_LIMITS.stoneUsedMax) e.stoneUsed = `Keep it under ${ITEM_LIMITS.stoneUsedMax} characters.`;
  }
  if (form.city.trim().length > ITEM_LIMITS.cityMax) e.city = `Keep it under ${ITEM_LIMITS.cityMax} characters.`;
  if (form.description.trim().length > ITEM_LIMITS.descriptionMax) e.description = `Keep the description under ${ITEM_LIMITS.descriptionMax} characters.`;
  return e;
};

export interface ItemPayload {
  speciality: string;
  title: string;
  /** Left out when the service type hides the field, so the saved value is kept — as the web form does. */
  stoneUsed?: string | null;
  city: string | null;
  description: string | null;
}

/** The body of `POST / PUT /api/fixers/me/items`. Pass the provider's service type so a hidden "stone used" is not sent. */
export const itemPayload = (form: ItemForm, serviceType?: string | null): ItemPayload => ({
  speciality: form.speciality,
  title: form.title.trim(),
  ...(serviceType == null || showsStone(serviceType) ? { stoneUsed: textOrNull(form.stoneUsed) } : {}),
  city: textOrNull(form.city),
  description: textOrNull(form.description),
});

export const sameItemForm = (a: ItemForm, b: ItemForm): boolean => JSON.stringify(itemPayload(a)) === JSON.stringify(itemPayload(b));

export const categoryOptions = (serviceType: string): { value: string; label: string }[] => subcategoriesFor(serviceType).map((s) => ({ value: s.key, label: s.label }));

/** After a service-type change the API clears the category: the item must be re-tagged. */
export const needsCategory = (row: Pick<FixerItem, 'speciality'>, serviceType: string): boolean => !row.speciality || !subcategoryKeys(serviceType).includes(row.speciality);
export const NEEDS_CATEGORY_TEXT = 'Needs a category — edit to re-tag';

/**
 * `updateMyItem`: an approved (or rejected) item goes back to review when its
 * text changes. True when saving `form` over `row` does that.
 */
export const editSendsItemToReview = (row: Pick<FixerItem, 'status' | 'speciality' | 'title' | 'description' | 'stoneUsed' | 'city'>, form: ItemForm, serviceType?: string | null): boolean => {
  if (row.status === 'pending_review') return false;
  const next = itemPayload(form, serviceType);
  return (
    next.speciality !== row.speciality ||
    next.title !== row.title ||
    next.description !== (row.description ?? null) ||
    (next.stoneUsed !== undefined && next.stoneUsed !== (row.stoneUsed ?? null)) ||
    next.city !== (row.city ?? null)
  );
};
export const ITEM_REVIEW_WARNING = 'This item is approved. Saving changes to its details sends it back to StoneMarket for review — it leaves your public page until it is approved again.';

const ITEM_STATUS: Record<ItemStatus, StatusMeta> = {
  pending_review: { label: 'Pending review', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
};
export const itemStatusMeta = (status: string): StatusMeta => ITEM_STATUS[status as ItemStatus] ?? { label: status.replace(/_/g, ' '), tone: 'neutral' };

export type ItemTabKey = 'all' | ItemStatus;
export const ITEM_TABS: readonly { key: ItemTabKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'approved', label: 'Approved' },
  { key: 'pending_review', label: 'In review' },
  { key: 'rejected', label: 'Rejected' },
];
export const inItemTab = (status: string, tab: ItemTabKey): boolean => tab === 'all' || status === tab;
export const countByItemTab = (rows: readonly { status: string }[]): Record<ItemTabKey, number> => {
  const out = { all: rows.length } as Record<ItemTabKey, number>;
  for (const s of ITEM_STATUSES) out[s] = rows.filter((r) => r.status === s).length;
  return out;
};

/** "Flooring · Lahore · Ziarat White" (the web card's second line). */
export const itemSubtitle = (row: Pick<FixerItem, 'speciality' | 'city' | 'stoneUsed'>, serviceType: string): string =>
  [needsCategory(row, serviceType) ? NEEDS_CATEGORY_TEXT : subcategoryLabel(serviceType, row.speciality), row.city, row.stoneUsed].filter(Boolean).join(' · ');

/** Cover of an item: the API's `coverUrl` when sent, else the cover photo / first photo / video poster (`coverOf` in fixers.public.ts). */
export const itemCoverUrl = (row: Pick<FixerItem, 'coverUrl' | 'media'>): string | null => {
  if (row.coverUrl) return row.coverUrl;
  const media = row.media ?? [];
  const cover = media.find((m) => m.isCover) ?? media.find((m) => m.type === 'image') ?? media[0];
  if (!cover) return null;
  return cover.type === 'image' ? cover.url : (cover.thumbnailUrl ?? null);
};
