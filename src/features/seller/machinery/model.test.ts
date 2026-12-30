import {
  MACHINERY_CATEGORIES,
  MACHINERY_CONDITIONS,
  MACHINERY_CURRENCIES,
  MACHINERY_LIMITS,
  MACHINERY_SHIPPING_NOTE_MAX,
  MACHINERY_TYPES,
  formatMachineryPrice,
  typeBelongsToCategory,
} from '@shared/machinery-schema';

import {
  MACHINERY_RANGES,
  MACHINERY_TABS,
  canSubmit,
  categoryOptions,
  countByTab,
  emptyForm,
  failedVideoReason,
  formFromRow,
  formPriceText,
  inTab,
  payloadOf,
  priceText,
  saveSendsToReview,
  typeOptions,
  validate,
  withCategory,
  type MachineryForm,
  type MachineryPayload,
} from './model';
import { publicMachineryPath } from './public-path';
import type { MachineryRow } from './types';

const YEAR = 2026;
const filled = (over: Partial<MachineryForm> = {}): MachineryForm => ({ ...emptyForm({ currency: 'PKR' }), title: 'Bridge saw 3.2m', location: 'Lahore', year: '2019', hoursRun: '1200', ...over });

/** What the API stores and sends back for a body (`createMachinery` / `updateMachinery`). */
const rowOf = (body: MachineryPayload, over: Partial<MachineryRow> = {}): MachineryRow => ({
  id: '6b2112885b42e82c9e373ea2',
  refNumber: 'MC-1002',
  status: 'draft',
  rejectionReason: null,
  createdAt: '2026-12-15T10:12:24.595Z',
  updatedAt: '2026-12-15T10:12:24.595Z',
  media: [],
  coverUrl: null,
  ...body,
  ...over,
});

describe('machinery form — defaults', () => {
  it('starts as the web form does; the currency follows the seller profile', () => {
    expect(emptyForm({ currency: 'USD' })).toMatchObject({ category: 'cutting', condition: 'used', currency: 'USD', machineType: '', includesParts: false, priceAmount: '' });
    expect(emptyForm({ currency: 'PKR' }).currency).toBe('PKR');
    expect(emptyForm(null).currency).toBe('PKR');
    // A profile currency machinery cannot price in falls back to PKR.
    expect(emptyForm({ currency: 'EUR' }).currency).toBe('PKR');
    for (const c of MACHINERY_CURRENCIES) expect(emptyForm({ currency: c }).currency).toBe(c);
  });
});

describe('machinery form — new vs used', () => {
  it('a used machine needs year and hours run', () => {
    const errors = validate(filled({ year: '', hoursRun: '' }), YEAR);
    expect(errors.year).toBe('Year is required for a used machine.');
    expect(errors.hoursRun).toBe('Hours run is required for a used machine.');
    expect(validate(filled({ hoursRun: '0' }), YEAR)).toEqual({});
  });

  it('a new machine needs neither, and sends them as null', () => {
    const form = filled({ condition: 'new', year: '', hoursRun: '' });
    expect(validate(form, YEAR)).toEqual({});
    expect(payloadOf(form)).toMatchObject({ condition: 'new', year: null, hoursRun: null });
  });

  it('used payload carries the numbers', () => {
    expect(payloadOf(filled({ powerKw: '7.5', maxCutWidthInch: '126', priceAmount: '2,500,000' }))).toMatchObject({
      condition: 'used',
      year: 2019,
      hoursRun: 1200,
      powerKw: 7.5,
      maxCutWidthInch: 126,
      priceAmount: 2500000,
    });
  });

  it('covers both shared conditions', () => {
    expect([...MACHINERY_CONDITIONS].sort()).toEqual(['new', 'used']);
  });
});

describe('machinery form — categories and machine types', () => {
  it('every category gives a valid payload, with and without each of its types', () => {
    expect(categoryOptions.map((o) => o.value)).toEqual([...MACHINERY_CATEGORIES]);
    for (const category of MACHINERY_CATEGORIES) {
      const bare = filled({ category });
      expect(validate(bare, YEAR)).toEqual({});
      expect(payloadOf(bare)).toMatchObject({ category, machineType: null });
      for (const type of MACHINERY_TYPES[category]) {
        const form = filled({ category, machineType: type.slug });
        expect(validate(form, YEAR)).toEqual({});
        const body = payloadOf(form);
        expect(typeBelongsToCategory(body.machineType!, body.category)).toBe(true);
      }
    }
  });

  it('offers legacy consumable types only on a form that already holds one', () => {
    const legacy = MACHINERY_TYPES.parts.filter((t) => t.legacy).map((t) => t.slug);
    expect(legacy.length).toBeGreaterThan(0);
    const fresh = typeOptions({ category: 'parts', machineType: '' }).map((o) => o.value);
    for (const slug of legacy) expect(fresh).not.toContain(slug);
    expect(fresh).toEqual(MACHINERY_TYPES.parts.filter((t) => !t.legacy).map((t) => t.slug));

    const held = typeOptions({ category: 'parts', machineType: legacy[0]! }).map((o) => o.value);
    expect(held).toContain(legacy[0]);
    for (const slug of legacy.slice(1)) expect(held).not.toContain(slug);
    // An old row keeps its legacy type through the form.
    const row = rowOf(payloadOf(filled({ category: 'parts' })), { machineType: legacy[0]! });
    expect(typeOptions(formFromRow(row)).map((o) => o.value)).toContain(legacy[0]);
  });

  it('changing the category clears the type; the same category keeps it', () => {
    const form = filled({ category: 'cutting', machineType: 'bridge_saw' });
    expect(withCategory(form, 'polishing')).toMatchObject({ category: 'polishing', machineType: '' });
    expect(withCategory(form, 'cutting')).toBe(form);
  });

  it('refuses a type of another category (the API does too)', () => {
    expect(validate(filled({ category: 'polishing', machineType: 'bridge_saw' }), YEAR).machineType).toBe('Machine type does not belong to the selected category.');
  });
});

describe('machinery form — price and currency', () => {
  it('an empty price is "price on inquiry" and is sent as null', () => {
    const form = filled();
    expect(payloadOf(form).priceAmount).toBeNull();
    expect(formPriceText(form)).toBe(formatMachineryPrice(null, 'PKR'));
    expect(formPriceText(form)).toBe('Price on inquiry');
  });

  it('formats with the shared helper in the chosen currency', () => {
    expect(formPriceText(filled({ priceAmount: '2500000' }))).toBe('Rs 2,500,000');
    expect(formPriceText(filled({ priceAmount: '18000', currency: 'USD' }))).toBe('US$ 18,000');
    expect(priceText({ priceAmount: 18000, currency: 'USD' })).toBe(formatMachineryPrice(18000, 'USD'));
    expect(priceText({ priceAmount: null, currency: 'USD' })).toBe('Price on inquiry');
  });

  it('refuses zero, decimals and text', () => {
    for (const priceAmount of ['0', '12.5', 'abc', '-5']) expect(validate(filled({ priceAmount }), YEAR).priceAmount).toBeTruthy();
    expect(validate(filled({ priceAmount: '1' }), YEAR)).toEqual({});
  });

  it('sends the currency of the form for both shared currencies', () => {
    for (const currency of MACHINERY_CURRENCIES) expect(payloadOf(filled({ currency })).currency).toBe(currency);
  });
});

describe('machinery form — ranges (the API rules)', () => {
  it('required text', () => {
    expect(validate(filled({ title: '   ' }), YEAR).title).toBe('Title is required.');
    expect(validate(filled({ location: '' }), YEAR).location).toBe('Location (city) is required.');
  });

  it('lengths', () => {
    expect(validate(filled({ title: 'x'.repeat(MACHINERY_LIMITS.titleMax + 1) }), YEAR).title).toBeTruthy();
    expect(validate(filled({ title: 'x'.repeat(MACHINERY_LIMITS.titleMax) }), YEAR).title).toBeUndefined();
    expect(validate(filled({ description: 'x'.repeat(MACHINERY_LIMITS.descriptionMax + 1) }), YEAR).description).toBeTruthy();
    expect(validate(filled({ shippingNote: 'x'.repeat(MACHINERY_SHIPPING_NOTE_MAX + 1) }), YEAR).shippingNote).toBeTruthy();
    expect(validate(filled({ make: 'x'.repeat(MACHINERY_RANGES.makeMax + 1) }), YEAR).make).toBeTruthy();
    expect(validate(filled({ location: 'x'.repeat(MACHINERY_RANGES.locationMax + 1) }), YEAR).location).toBeTruthy();
  });

  it('year: 1950 … next year', () => {
    expect(validate(filled({ year: '1949' }), YEAR).year).toBeTruthy();
    expect(validate(filled({ year: '1950' }), YEAR).year).toBeUndefined();
    expect(validate(filled({ year: String(YEAR + 1) }), YEAR).year).toBeUndefined();
    expect(validate(filled({ year: String(YEAR + 2) }), YEAR).year).toBeTruthy();
    expect(validate(filled({ year: '20x9' }), YEAR).year).toBeTruthy();
  });

  it('hours, cut width, power', () => {
    expect(validate(filled({ hoursRun: String(MACHINERY_RANGES.hoursRunMax + 1) }), YEAR).hoursRun).toBeTruthy();
    expect(validate(filled({ hoursRun: '12.5' }), YEAR).hoursRun).toBeTruthy();
    expect(validate(filled({ maxCutWidthInch: '0' }), YEAR).maxCutWidthInch).toBeTruthy();
    expect(validate(filled({ maxCutWidthInch: '1001' }), YEAR).maxCutWidthInch).toBeTruthy();
    expect(validate(filled({ maxCutWidthInch: '126' }), YEAR).maxCutWidthInch).toBeUndefined();
    expect(validate(filled({ powerKw: '0' }), YEAR).powerKw).toBeTruthy();
    expect(validate(filled({ powerKw: '5000.5' }), YEAR).powerKw).toBeTruthy();
    expect(validate(filled({ powerKw: '7.5' }), YEAR).powerKw).toBeUndefined();
  });
});

describe('machinery form — round trip', () => {
  const full = filled({
    title: '  Bridge saw 3.2m  ',
    category: 'cutting',
    machineType: 'bridge_saw',
    make: 'Breton',
    model: 'Smart-Cut',
    maxCutWidthInch: '126',
    powerKw: '7.5',
    priceAmount: '2500000',
    currency: 'USD',
    shippingNote: 'Buyer collects',
    includesParts: true,
    description: 'Runs daily.',
  });

  it('form → payload → row → form', () => {
    const body = payloadOf(full);
    const back = formFromRow(rowOf(body));
    expect(back).toEqual({ ...full, title: 'Bridge saw 3.2m' });
    expect(payloadOf(back)).toEqual(body);
  });

  it('holds for every category in both conditions', () => {
    for (const category of MACHINERY_CATEGORIES)
      for (const condition of MACHINERY_CONDITIONS) {
        const form = filled({ category, condition, machineType: MACHINERY_TYPES[category].find((t) => !t.legacy)!.slug, ...(condition === 'new' ? { year: '', hoursRun: '' } : {}) });
        const body = payloadOf(form);
        expect(formFromRow(rowOf(body))).toEqual(form);
      }
  });

  it('empty optional fields clear with null (never an empty string)', () => {
    const body = payloadOf(filled({ condition: 'new', year: '', hoursRun: '' }));
    for (const key of ['make', 'model', 'year', 'hoursRun', 'maxCutWidthInch', 'powerKw', 'description', 'priceAmount', 'machineType', 'shippingNote'] as const) expect(body[key]).toBeNull();
  });

  it('reads a sparse old row without throwing', () => {
    expect(formFromRow({ title: 'Old', category: 'nope', condition: undefined, currency: null })).toMatchObject({ title: 'Old', category: 'cutting', condition: 'used', currency: 'PKR' });
  });
});

describe('machinery — status behaviour, tabs, public path', () => {
  it('saving a live or rejected machine sends it to review; submit only from draft / rejected', () => {
    expect((['draft', 'pending_review', 'active', 'rejected', 'archived'] as const).filter((s) => saveSendsToReview(s))).toEqual(['active', 'rejected']);
    expect((['draft', 'pending_review', 'active', 'rejected', 'archived'] as const).filter((s) => canSubmit(s))).toEqual(['draft', 'rejected']);
    expect(canSubmit(null)).toBe(true);
  });

  it('tabs count every status once', () => {
    const rows = [{ status: 'draft' }, { status: 'active' }, { status: 'active' }, { status: 'archived' }, { status: 'rejected' }, { status: 'pending_review' }];
    expect(countByTab(rows)).toEqual({ all: 6, active: 2, pending_review: 1, draft: 1, rejected: 1, archived: 1 });
    expect(MACHINERY_TABS.map((t) => t.key)).toEqual(['all', 'active', 'pending_review', 'draft', 'rejected', 'archived']);
    expect(inTab('active', 'all')).toBe(true);
    expect(inTab('active', 'draft')).toBe(false);
  });

  it('shows the reason of a failed video', () => {
    expect(failedVideoReason({ media: [] })).toBeNull();
    expect(failedVideoReason({ media: [{ id: 'v', type: 'video', url: '', processingStatus: 'failed', failureReason: 'Video is 12 min — the limit is 10 min.' }] })).toBe('Video is 12 min — the limit is 10 min.');
    expect(failedVideoReason({ media: [{ id: 'v', type: 'video', url: '', processingStatus: 'ready' }] })).toBeNull();
  });

  it('builds the buyer-site path like the API (`machineryPath`)', () => {
    expect(publicMachineryPath({ id: '6b2112885b42e82c9e373ea2', title: 'Bridge Saw 3.2m — 2019!', category: 'cutting' })).toBe('/machinery/bridge-saw-32m-2019-cutting-6b2112885b42e82c9e373ea2');
    expect(publicMachineryPath({ id: 'abc', title: 'مشین', category: '' })).toBe('/machinery/machine-abc');
  });
});
