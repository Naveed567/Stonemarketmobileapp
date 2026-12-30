import { COUNTRY_CODES } from '@shared/seller-schema';
import {
  SUPPLY_CATEGORIES,
  SUPPLY_LIMITS,
  SUPPLY_PRICE_UNITS,
  SUPPLY_STOCK_STATUSES,
  formatSupplyPrice,
  normalizeSupplySpecs,
  publicSupplyPath,
  supplyCurrencyFor,
  supplyMoqLabel,
} from '@shared/supplies-schema';
import { SUPPLY_FORM_RULES, supplyFormProblems, supplyUnitChoices } from '@shared/supplies-schema/form-rules';

import {
  FAILED_VIDEO,
  NO_PHOTO,
  actionsFor,
  canAddSpec,
  canSubmit,
  categoryOptions,
  currencyFor,
  emptyForm,
  failedVideoReason,
  fieldRequired,
  formFromRow,
  formMoqText,
  formPriceText,
  madeInOptions,
  payloadOf,
  priceText,
  publicPathOf,
  rowSubtitle,
  saveSendsToReview,
  showsField,
  specHints,
  specsOf,
  stockLine,
  stockOptions,
  submitBlocker,
  titleExample,
  unitOptions,
  validate,
  withCategory,
  type SupplyForm,
  type SupplyPayload,
} from './model';
import type { SupplyRow, SupplyStatus } from './types';

const filled = (over: Partial<SupplyForm> = {}): SupplyForm => ({ ...emptyForm({ city: 'Karachi' }), category: 'blades_discs', title: '350 mm diamond blade', priceAmount: '4500', ...over });

/** What the API stores and sends back: the body merged over the stored row (`updateSupply`), fields that were not sent keep their value. */
const rowOf = (body: SupplyPayload, over: Partial<SupplyRow> = {}): SupplyRow => ({
  id: '6b2112885b42e82c9e373ea2',
  refNumber: 'SP-1002',
  brand: null,
  model: null,
  madeIn: null,
  currency: 'PKR',
  sellerCountry: 'PK',
  status: 'draft',
  rejectionReason: null,
  createdAt: '2026-12-15T10:12:24.595Z',
  updatedAt: '2026-12-15T10:12:24.595Z',
  media: [],
  coverUrl: null,
  ...over,
  ...body,
});

describe('supplies form — defaults', () => {
  it('starts as the web form does; the city starts at the seller city', () => {
    expect(emptyForm({ city: 'Karachi' })).toEqual({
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
      city: 'Karachi',
    });
    expect(emptyForm(null).city).toBe('');
  });

  it('the currency is the API rule, never a choice', () => {
    for (const [country, currency] of [['PK', 'USD'], ['PK', 'PKR'], ['TR', 'USD'], ['TR', 'PKR'], ['IT', 'EUR'], [null, null]] as const)
      expect(currencyFor({ country, currency })).toBe(supplyCurrencyFor(country, currency));
    expect(currencyFor(null)).toBe('PKR');
    expect('currency' in payloadOf(filled())).toBe(false);
  });

  it('options are the shared lists', () => {
    expect(categoryOptions.map((o) => o.value)).toEqual([...SUPPLY_CATEGORIES]);
    expect(stockOptions.map((o) => o.value)).toEqual([...SUPPLY_STOCK_STATUSES]);
    expect(madeInOptions[0]).toEqual({ value: '', label: 'Not specified' });
    expect(madeInOptions.slice(1).map((o) => o.value).sort()).toEqual([...COUNTRY_CODES].sort());
  });
});

describe('supplies form — the category drives the form (shared rules)', () => {
  it('every category: its units, default unit, fields and a valid payload', () => {
    for (const category of SUPPLY_CATEGORIES) {
      const rule = SUPPLY_FORM_RULES[category];
      const form = withCategory(filled({ category: '' }), category);
      expect(form.priceUnit).toBe(rule.defaultUnit);
      expect(unitOptions(form).map((o) => o.value)).toEqual([...rule.units]);
      expect(titleExample(form)).toBe(rule.titleExample);
      expect(specHints(form)).toEqual([...rule.specHints]);
      for (const field of ['brand', 'model', 'madeIn'] as const) {
        expect(showsField(form, field)).toBe(rule[field] !== 'hidden');
        expect(fieldRequired(form, field)).toBe(rule[field] === 'required');
      }
      const typed = { ...form, brand: 'Tenax', model: 'X-1', madeIn: 'IT' };
      expect(validate(typed)).toEqual({});
      const body = payloadOf(typed);
      // A hidden field is not sent, so the row keeps what an older form saved.
      expect('brand' in body).toBe(rule.brand !== 'hidden');
      expect('model' in body).toBe(rule.model !== 'hidden');
      expect('madeIn' in body).toBe(rule.madeIn !== 'hidden');
      expect(SUPPLY_PRICE_UNITS).toContain(body.priceUnit);
    }
  });

  it('before a category is chosen every product field shows and every unit is offered', () => {
    const form = emptyForm();
    for (const field of ['brand', 'model', 'madeIn'] as const) expect(showsField(form, field)).toBe(true);
    expect(unitOptions(form).map((o) => o.value)).toEqual([...SUPPLY_PRICE_UNITS]);
    expect(specHints(form)).toEqual([]);
  });

  it('a category change keeps a unit the seller picked while the new category offers it', () => {
    const form = filled({ category: 'blades_discs', priceUnit: 'per_set' });
    expect(withCategory(form, 'segments', { unitTouched: true }).priceUnit).toBe('per_set');
    expect(withCategory(form, 'segments', { unitTouched: false }).priceUnit).toBe(SUPPLY_FORM_RULES.segments.defaultUnit);
    expect(withCategory(form, 'wire_saw', { unitTouched: true }).priceUnit).toBe(SUPPLY_FORM_RULES.wire_saw.defaultUnit);
    expect(withCategory(form, 'blades_discs')).toBe(form);
  });

  it('an older row keeps its unit under its own category', () => {
    const saved = { category: 'wire_saw', unit: 'per_kg' };
    expect(unitOptions({ category: 'wire_saw' }, saved).map((o) => o.value)).toEqual(supplyUnitChoices('wire_saw', 'per_kg'));
    expect(unitOptions({ category: 'wire_saw' }, saved).map((o) => o.value)).toContain('per_kg');
    expect(unitOptions({ category: 'segments' }, saved).map((o) => o.value)).not.toContain('per_kg');
    expect(withCategory(filled({ category: 'segments', priceUnit: 'per_kg' }), 'wire_saw', { unitTouched: true, saved }).priceUnit).toBe('per_kg');
  });

  it('spec suggestions leave out names already on the form', () => {
    const form = filled({ category: 'blades_discs', specs: [{ key: 'diameter', value: '350 mm' }] });
    expect(specHints(form)).toEqual(SUPPLY_FORM_RULES.blades_discs.specHints.filter((h) => h !== 'Diameter'));
  });
});

describe('supplies form — validation', () => {
  it('flags everything the shared check flags, with its words', () => {
    const form = emptyForm();
    const shared = supplyFormProblems(form);
    expect(Object.keys(shared).sort()).toEqual(['category', 'city', 'priceAmount', 'title']);
    expect(validate(form)).toMatchObject(shared);
  });

  it('price: required unless on inquiry; whole, 1 … max', () => {
    expect(validate(filled({ priceAmount: '' })).priceAmount).toBe('Enter a price, or choose price on inquiry.');
    expect(validate(filled({ priceAmount: '', priceOnRequest: true }))).toEqual({});
    for (const priceAmount of ['0', '12.5', 'abc', '-5', String(SUPPLY_LIMITS.maxPrice + 1)]) expect(validate(filled({ priceAmount }), 'USD').priceAmount).toContain('Price (USD) must be a whole number');
    expect(validate(filled({ priceAmount: String(SUPPLY_LIMITS.maxPrice) }))).toEqual({});
    expect(validate(filled({ priceAmount: '4,500' }))).toEqual({});
    // A bad amount is ignored while the price is on inquiry (it is not sent).
    expect(validate(filled({ priceAmount: 'abc', priceOnRequest: true }))).toEqual({});
  });

  it('minimum order: empty or whole, 1 … max', () => {
    expect(validate(filled({ moq: '' }))).toEqual({});
    for (const moq of ['0', '2.5', 'x', String(SUPPLY_LIMITS.maxMoq + 1)]) expect(validate(filled({ moq })).moq).toBeTruthy();
    expect(validate(filled({ moq: String(SUPPLY_LIMITS.maxMoq) }))).toEqual({});
  });

  it('lengths and the made-in country', () => {
    expect(validate(filled({ title: 'x'.repeat(SUPPLY_LIMITS.titleMax + 1) })).title).toBeTruthy();
    expect(validate(filled({ title: 'x'.repeat(SUPPLY_LIMITS.titleMax) })).title).toBeUndefined();
    expect(validate(filled({ brand: 'x'.repeat(SUPPLY_LIMITS.brandMax + 1) })).brand).toBeTruthy();
    expect(validate(filled({ model: 'x'.repeat(SUPPLY_LIMITS.modelMax + 1) })).model).toBeTruthy();
    expect(validate(filled({ description: 'x'.repeat(SUPPLY_LIMITS.descriptionMax + 1) })).description).toBeTruthy();
    expect(validate(filled({ city: 'x'.repeat(SUPPLY_LIMITS.cityMax + 1) })).city).toBeTruthy();
    expect(validate(filled({ city: ' ' })).city).toBe('Which city is the stock in?');
    expect(validate(filled({ madeIn: 'ZZ' })).madeIn).toBeTruthy();
    expect(validate(filled({ madeIn: 'IT' })).madeIn).toBeUndefined();
    // A hidden field is not checked (it is not sent).
    expect(validate(filled({ category: 'cleaners', priceUnit: 'per_litre', model: 'x'.repeat(SUPPLY_LIMITS.modelMax + 1) })).model).toBeUndefined();
  });

  it('spec rows: both halves, lengths, at most 12 — and whatever passes, the API accepts', () => {
    expect(validate(filled({ specs: [{ key: 'Diameter', value: '' }] })).specs).toBe('Every spec row needs both a name and a value.');
    expect(validate(filled({ specs: [{ key: '', value: '350 mm' }] })).specs).toBeTruthy();
    expect(validate(filled({ specs: [{ key: 'x'.repeat(SUPPLY_LIMITS.specKeyMax + 1), value: '1' }] })).specs).toBeTruthy();
    expect(validate(filled({ specs: [{ key: 'k', value: 'x'.repeat(SUPPLY_LIMITS.specValueMax + 1) }] })).specs).toBeTruthy();
    const many = Array.from({ length: SUPPLY_LIMITS.maxSpecs + 1 }, (_, i) => ({ key: `k${i}`, value: 'v' }));
    expect(validate(filled({ specs: many })).specs).toBe(`At most ${SUPPLY_LIMITS.maxSpecs} spec rows`);
    expect(canAddSpec({ specs: many.slice(0, SUPPLY_LIMITS.maxSpecs) })).toBe(false);
    expect(canAddSpec({ specs: many.slice(0, SUPPLY_LIMITS.maxSpecs - 1) })).toBe(true);

    const ok = filled({ specs: [{ key: ' Diameter ', value: ' 350 mm ' }, { key: '', value: '' }, { key: 'diameter', value: '400 mm' }, { key: 'Bore', value: '50 mm' }] });
    expect(validate(ok)).toEqual({});
    expect(specsOf(ok)).toEqual([{ key: 'Diameter', value: '350 mm' }, { key: 'Bore', value: '50 mm' }]);
    // The API's own normaliser leaves the sent rows untouched.
    expect(normalizeSupplySpecs(payloadOf(ok).specs)).toEqual(payloadOf(ok).specs);
  });
});

describe('supplies form — price text', () => {
  it('uses the shared formatter with the profile currency', () => {
    expect(formPriceText(filled(), 'PKR')).toBe(formatSupplyPrice({ priceAmount: 4500, currency: 'PKR', priceUnit: 'per_piece' }));
    expect(formPriceText(filled(), 'PKR')).toBe('Rs 4,500 / piece');
    expect(formPriceText(filled({ priceAmount: '12', priceUnit: 'per_litre' }), 'USD')).toBe('US$ 12 / litre');
    expect(formPriceText(filled({ priceOnRequest: true }), 'PKR')).toBe('Price on inquiry');
    expect(formPriceText(filled({ priceAmount: '' }), 'PKR')).toBe('Price on inquiry');
  });

  it('a row shows the API label, else the shared formatter', () => {
    expect(priceText({ priceAmount: 4500, currency: 'PKR', priceUnit: 'per_piece', priceOnRequest: false, priceLabel: 'Rs 4,500 / piece' })).toBe('Rs 4,500 / piece');
    expect(priceText({ priceAmount: 12, currency: 'USD', priceUnit: 'per_litre', priceOnRequest: false })).toBe('US$ 12 / litre');
    expect(priceText({ priceAmount: null, currency: 'PKR', priceUnit: 'per_piece', priceOnRequest: true })).toBe('Price on inquiry');
  });

  it('minimum order and row lines', () => {
    expect(formMoqText(filled({ moq: '10' }))).toBe(supplyMoqLabel(10, 'per_piece'));
    expect(formMoqText(filled({ moq: '' }))).toBeNull();
    expect(stockLine({ stockStatus: 'in_stock', moq: 10, priceUnit: 'per_piece' })).toBe('In stock · Min. order 10 pieces');
    expect(stockLine({ stockStatus: 'on_order', moq: null, priceUnit: 'per_kg' })).toBe('On order');
    expect(rowSubtitle({ category: 'blades_discs', brand: 'Tenax', model: 'X-1', city: 'Karachi', refNumber: 'SP-1002' })).toBe('Saw blade / disc · Tenax X-1 · Karachi · SP-1002');
    expect(rowSubtitle({ category: 'cleaners', brand: null, model: null, city: null, refNumber: null })).toBe('Cleaner / polish');
  });
});

describe('supplies form — round trip', () => {
  const full = filled({
    category: 'blades_discs',
    title: '  350 mm diamond blade for granite  ',
    brand: 'Tenax',
    model: 'TB-350',
    madeIn: 'IT',
    description: 'For bridge saws.',
    specs: [{ key: 'Diameter', value: '350 mm' }, { key: 'Bore', value: '50 mm' }],
    priceAmount: '4500',
    priceUnit: 'per_piece',
    moq: '10',
    stockStatus: 'on_order',
    city: 'Karachi (SITE)',
  });

  it('form → payload → row → form', () => {
    expect(validate(full)).toEqual({});
    const body = payloadOf(full);
    expect(body).toMatchObject({ priceAmount: 4500, moq: 10, madeIn: 'IT', priceOnRequest: false });
    const back = formFromRow(rowOf(body));
    expect(back).toEqual({ ...full, title: '350 mm diamond blade for granite' });
    expect(payloadOf(back)).toEqual(body);
  });

  it('holds for every category, unit and stock status', () => {
    for (const category of SUPPLY_CATEGORIES)
      for (const priceUnit of SUPPLY_FORM_RULES[category].units)
        for (const stockStatus of SUPPLY_STOCK_STATUSES) {
          const rule = SUPPLY_FORM_RULES[category];
          const form = { ...full, title: 'Item', category, priceUnit, stockStatus, model: rule.model === 'hidden' ? '' : 'TB-350' };
          expect(validate(form)).toEqual({});
          expect(formFromRow(rowOf(payloadOf(form)))).toEqual(form);
        }
  });

  it('a field the category hides keeps the value an older form saved', () => {
    const form = filled({ category: 'cleaners', priceUnit: 'per_litre', model: '' });
    const row = rowOf(payloadOf(form), { model: 'OLD-1' });
    expect(row.model).toBe('OLD-1');
    expect(formFromRow(row).model).toBe('OLD-1');
  });

  it('price on inquiry sends no amount; empty optional fields clear with null', () => {
    const body = payloadOf(filled({ priceOnRequest: true, priceAmount: '4500' }));
    expect(body).toMatchObject({ priceOnRequest: true, priceAmount: null });
    for (const key of ['brand', 'model', 'madeIn', 'description', 'moq'] as const) expect(body[key]).toBeNull();
    expect(body.specs).toEqual([]);
  });

  it('reads a sparse old row without throwing', () => {
    expect(formFromRow({ title: 'Old', category: 'nope', priceUnit: 'per_ton', stockStatus: undefined, specs: null, madeIn: 'it' })).toMatchObject({
      title: 'Old',
      category: '',
      priceUnit: 'per_piece',
      stockStatus: 'in_stock',
      specs: [],
      madeIn: 'IT',
    });
  });
});

describe('supplies — status behaviour, submit rules, public path', () => {
  const statuses: SupplyStatus[] = ['draft', 'pending_review', 'approved_pending_encode', 'active', 'rejected', 'sold', 'archived'];

  it('saving a live or rejected listing sends it to review; submit from draft / rejected', () => {
    expect(statuses.filter((s) => saveSendsToReview(s))).toEqual(['active', 'rejected']);
    expect(statuses.filter((s) => canSubmit(s))).toEqual(['draft', 'rejected']);
    expect(canSubmit(null)).toBe(true);
  });

  it('row actions per status are the API transitions', () => {
    expect(actionsFor('draft')).toEqual(['submit', 'archive', 'delete']);
    expect(actionsFor('rejected')).toEqual(['submit', 'archive']);
    expect(actionsFor('pending_review')).toEqual(['archive']);
    expect(actionsFor('approved_pending_encode')).toEqual(['archive']);
    expect(actionsFor('active')).toEqual(['archive']);
    expect(actionsFor('archived')).toEqual(['unarchive']);
    expect(actionsFor('sold')).toEqual(['unarchive']);
  });

  it('submit needs a photo; a video is optional but not a failed one', () => {
    expect(submitBlocker([])).toBe(NO_PHOTO);
    expect(submitBlocker(null)).toBe(NO_PHOTO);
    expect(submitBlocker([{ type: 'video', processingStatus: 'ready' }])).toBe(NO_PHOTO);
    expect(submitBlocker([{ type: 'image' }])).toBeNull();
    expect(submitBlocker([{ type: 'image' }, { type: 'video', processingStatus: 'processing' }])).toBeNull();
    expect(submitBlocker([{ type: 'image' }, { type: 'video', processingStatus: 'failed' }])).toBe(FAILED_VIDEO);
  });

  it('shows the reason of a failed video', () => {
    expect(failedVideoReason({ media: [] })).toBeNull();
    expect(failedVideoReason({ media: [{ id: 'v', type: 'video', url: '', processingStatus: 'failed', failureReason: 'Video rejected — longer than 2 minutes. Trim it and upload again.' }] })).toBe('Video rejected — longer than 2 minutes. Trim it and upload again.');
  });

  it('the public path is the API path, else the shared builder', () => {
    const row = { id: '6b2112885b42e82c9e373ea2', title: '350 mm blade', city: 'Karachi (SITE)', sellerCountry: 'PK' };
    expect(publicPathOf(row)).toBe(publicSupplyPath(row));
    expect(publicPathOf(row)).toBe('/supplies/350-mm-blade-karachi-6b2112885b42e82c9e373ea2');
    expect(publicPathOf({ ...row, path: '/supplies/from-api-6b2112885b42e82c9e373ea2' })).toBe('/supplies/from-api-6b2112885b42e82c9e373ea2');
  });
});
