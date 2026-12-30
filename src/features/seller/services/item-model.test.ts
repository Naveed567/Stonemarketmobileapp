import { ITEM_STATUSES, SERVICE_TYPES, subcategoriesFor, subcategoryKeys } from '@shared/fixers-schema';
import { SERVICE_FORM_RULES } from '@shared/fixers-schema/form-rules';

import {
  ITEM_LIMITS,
  ITEM_TABS,
  NEEDS_CATEGORY_TEXT,
  categoryOptions,
  countByItemTab,
  editSendsItemToReview,
  emptyItemForm,
  inItemTab,
  itemCoverUrl,
  itemFormFromRow,
  itemPayload,
  itemStatusMeta,
  itemSubtitle,
  itemTitleExample,
  needsCategory,
  sameItemForm,
  showsStone,
  stoneRequired,
  validateItem,
} from './item-model';
import type { FixerItem } from './types';

const row = (over: Partial<FixerItem> = {}): FixerItem => ({
  id: 'i1',
  speciality: 'flooring',
  title: 'Lobby flooring, 1,200 sq ft',
  description: 'Two weeks.',
  stoneUsed: 'Ziarat White',
  city: 'Lahore',
  status: 'approved',
  rejectionReason: null,
  sortOrder: 0,
  media: [],
  ...over,
});

describe('new item', () => {
  it('starts on the first speciality of the provider that belongs to the type, else the first category', () => {
    expect(emptyItemForm({ serviceType: 'fixing_installation', specialities: ['stairs', 'flooring'] }).speciality).toBe('stairs');
    expect(emptyItemForm({ serviceType: 'transport_crane', specialities: ['stairs'] }).speciality).toBe(subcategoryKeys('transport_crane')[0]);
    expect(emptyItemForm(null).speciality).toBe('');
  });

  it.each(SERVICE_TYPES)('%s: the category options are exactly its sub-categories', (type) => {
    expect(categoryOptions(type)).toEqual(subcategoriesFor(type).map((s) => ({ value: s.key, label: s.label })));
    for (const key of subcategoryKeys(type)) expect(validateItem({ ...emptyItemForm(null), title: 'Job', speciality: key }, type)).toEqual({});
  });
});

describe('validation', () => {
  it('title and category are required (web messages)', () => {
    expect(validateItem(emptyItemForm(null), 'fixing_installation')).toEqual({ title: 'Give the item a title.', speciality: 'Choose a category.' });
  });

  it('a category of another type is refused, as the API does', () => {
    expect(validateItem({ ...emptyItemForm(null), title: 'Job', speciality: 'flooring' }, 'polishing_restoration').speciality).toBe('Choose a category.');
  });

  it('lengths follow the API', () => {
    const base = { ...emptyItemForm(null), title: 'Job', speciality: 'flooring' };
    expect(validateItem({ ...base, title: 'x'.repeat(ITEM_LIMITS.titleMax) }, 'fixing_installation')).toEqual({});
    expect(validateItem({ ...base, title: 'x'.repeat(ITEM_LIMITS.titleMax + 1) }, 'fixing_installation').title).toBeDefined();
    expect(validateItem({ ...base, stoneUsed: 'x'.repeat(ITEM_LIMITS.stoneUsedMax + 1) }, 'fixing_installation').stoneUsed).toBeDefined();
    expect(validateItem({ ...base, city: 'x'.repeat(ITEM_LIMITS.cityMax + 1) }, 'fixing_installation').city).toBeDefined();
    expect(validateItem({ ...base, description: 'x'.repeat(ITEM_LIMITS.descriptionMax + 1) }, 'fixing_installation').description).toBeDefined();
  });
});

describe('payload', () => {
  it('trims and sends null for blanks', () => {
    expect(itemPayload({ speciality: 'stairs', title: '  Stairs ', stoneUsed: ' ', city: '', description: ' d ' })).toEqual({ speciality: 'stairs', title: 'Stairs', stoneUsed: null, city: null, description: 'd' });
  });

  it('row → form → payload round trip', () => {
    const r = row();
    const form = itemFormFromRow(r);
    expect(itemPayload(form)).toEqual({ speciality: r.speciality, title: r.title, stoneUsed: r.stoneUsed, city: r.city, description: r.description });
    expect(sameItemForm(form, itemFormFromRow(r))).toBe(true);
    expect(sameItemForm(form, { ...form, title: `${form.title} ` })).toBe(true);
    expect(sameItemForm(form, { ...form, city: 'Multan' })).toBe(false);
  });
});

describe('review rule', () => {
  it('an approved or rejected item goes back to review only when its text changes', () => {
    const r = row();
    const form = itemFormFromRow(r);
    expect(editSendsItemToReview(r, form)).toBe(false);
    expect(editSendsItemToReview(r, { ...form, title: 'Other' })).toBe(true);
    expect(editSendsItemToReview(r, { ...form, city: '' })).toBe(true);
    expect(editSendsItemToReview(row({ status: 'rejected' }), { ...form, description: 'More' })).toBe(true);
    expect(editSendsItemToReview(row({ status: 'pending_review' }), { ...form, title: 'Other' })).toBe(false);
    // null and "" are the same nothing
    const bare = row({ description: null, stoneUsed: null, city: null });
    expect(editSendsItemToReview(bare, itemFormFromRow(bare))).toBe(false);
  });
});

describe('list helpers', () => {
  it('an item whose category was cleared needs re-tagging', () => {
    expect(needsCategory({ speciality: '' }, 'fixing_installation')).toBe(true);
    expect(needsCategory({ speciality: 'flooring' }, 'cutting_fabrication')).toBe(true);
    expect(needsCategory({ speciality: 'flooring' }, 'fixing_installation')).toBe(false);
    expect(itemSubtitle({ speciality: '', city: 'Lahore', stoneUsed: null }, 'fixing_installation')).toBe(`${NEEDS_CATEGORY_TEXT} · Lahore`);
    expect(itemSubtitle(row(), 'fixing_installation')).toBe('Flooring · Lahore · Ziarat White');
  });

  it('tabs cover every item status', () => {
    for (const s of ITEM_STATUSES) {
      expect(ITEM_TABS.some((t) => t.key === s)).toBe(true);
      expect(itemStatusMeta(s).label).not.toBe('');
      expect(inItemTab(s, 'all')).toBe(true);
      expect(inItemTab(s, s)).toBe(true);
    }
    expect(countByItemTab([row(), row({ status: 'rejected' }), row({ status: 'pending_review' }), row()])).toEqual({ all: 4, approved: 2, rejected: 1, pending_review: 1 });
  });

  it('cover: the API value, else cover photo, first photo, video poster', () => {
    expect(itemCoverUrl(row({ coverUrl: 'https://c/x.jpg' }))).toBe('https://c/x.jpg');
    expect(itemCoverUrl(row())).toBeNull();
    const photo = { id: 'm1', kind: 'item' as const, type: 'image' as const, url: 'https://c/1.jpg' };
    const cover = { id: 'm2', kind: 'item' as const, type: 'image' as const, url: 'https://c/2.jpg', isCover: true };
    const video = { id: 'm3', kind: 'item' as const, type: 'video' as const, url: 'https://v/3.m3u8', thumbnailUrl: 'https://v/3.jpg' };
    expect(itemCoverUrl(row({ media: [photo, cover] }))).toBe('https://c/2.jpg');
    expect(itemCoverUrl(row({ media: [video, photo] }))).toBe('https://c/1.jpg');
    expect(itemCoverUrl(row({ media: [video] }))).toBe('https://v/3.jpg');
  });
});

describe('"stone used" follows the service type (shared form rules)', () => {
  it.each(SERVICE_TYPES)('%s', (type) => {
    const rule = SERVICE_FORM_RULES[type];
    const form = { ...itemFormFromRow(row()), speciality: subcategoryKeys(type)[0]! };
    expect(showsStone(type)).toBe(rule.itemStone !== 'hidden');
    expect(stoneRequired(type)).toBe(rule.itemStone === 'required');
    expect(itemTitleExample(type)).toBe(rule.itemTitleExample);
    expect('stoneUsed' in itemPayload(form, type)).toBe(rule.itemStone !== 'hidden');
    expect(validateItem(form, type)).toEqual({});
  });

  it('a hidden stone is neither checked nor a reason for a new review', () => {
    const form = { ...itemFormFromRow(row({ speciality: subcategoryKeys('transport_crane')[0]! })), stoneUsed: 'x'.repeat(ITEM_LIMITS.stoneUsedMax + 1) };
    expect(validateItem(form, 'transport_crane').stoneUsed).toBeUndefined();
    expect(editSendsItemToReview(row({ speciality: form.speciality }), form, 'transport_crane')).toBe(false);
    expect(editSendsItemToReview(row({ speciality: form.speciality }), form, 'fixing_installation')).toBe(true);
  });
});
