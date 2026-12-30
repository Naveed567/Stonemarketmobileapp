import {
  ALL_APPLICATIONS,
  ALL_PRICE_UNITS,
  APPLICATION_SUGGESTIONS,
  BAG_WEIGHT_MAX_KG,
  FIELD_LIMITS,
  NEW_LISTING_PRODUCT_TYPES,
  PRICE_TYPES,
  PRODUCT_RULES,
  PRODUCT_TYPES,
  ProductFieldError,
  STONE_CATEGORIES,
  STONE_FINISHES,
  formForProductType,
  productPatch,
  publicListingPath,
  type ProductType,
} from '@shared/listing-schema';
import { LISTING_FIELD_STEP } from '@shared/listing-schema/listing-steps';

import { formatListingPrice } from '@/features/listings/format';

import {
  FIELD_ORDER,
  PRICE_TYPE_LABELS,
  actionsFor,
  bagWeightOf,
  brandVisible,
  canSubmit,
  emptyForm,
  failedVideoReason,
  firstError,
  firstProblem,
  formFromRow,
  payloadOf,
  pricePreviewOf,
  sameForm,
  saveSendsToReview,
  stepsWithErrors,
  usesFor,
  validate,
  withApplications,
  withCategory,
  withColour,
  withHubColour,
  withPriceUnit,
  withProductType,
  withStoneName,
  type ListingForm,
} from './model';
import type { ListingPayload, SellerListingBase } from './types';

/** A complete form of one product type, filled the way a seller would (type → stone → the rest). */
const good = (t: ProductType = 'slab', over: Partial<ListingForm> = {}): ListingForm => {
  const rules = PRODUCT_RULES[t];
  const base = withStoneName(withCategory(withProductType(emptyForm({ city: 'Rawalpindi' }), t), 'marble'), 'Ziarat White');
  return {
    ...base,
    title: 'Ziarat White — fresh lot',
    finish: rules.finish ? 'polished' : '',
    surface: rules.surface ? 'unpolished' : '',
    sizeRangesMm: rules.sizeRanges ? ['2-5', '5-8'] : [],
    priceAmount: '450',
    ...over,
  };
};

/**
 * What the API stores for a body on create: `listingBody`'s plain fields, then
 * the shared `productPatch` — the very function the API runs. Throws what the
 * API would answer 400 with.
 */
const apiStores = (p: ListingPayload): SellerListingBase => {
  if (!p.title || p.title.length > FIELD_LIMITS.title) throw new Error('title');
  if (!(STONE_CATEGORIES as readonly string[]).includes(p.stoneCategory)) throw new Error('stoneCategory');
  if (!p.city || p.city.length > FIELD_LIMITS.city) throw new Error('city');
  if (!p.stoneName && PRODUCT_RULES[p.productType].stoneName === 'required') throw new Error('stoneName');
  if (p.finish === undefined && PRODUCT_RULES[p.productType].finish) throw new Error('finish');
  if (!(PRICE_TYPES as readonly string[]).includes(p.priceType)) throw new Error('priceType');
  const onRequest = p.priceType === 'on_request';
  if (!onRequest && (p.priceAmount === undefined || p.priceUnit === undefined)) throw new Error('priceAmount and priceUnit are required unless price is on_request');
  if (p.priceAmount !== undefined && (!Number.isInteger(p.priceAmount) || p.priceAmount < 1)) throw new Error('priceAmount');
  if (p.priceUnit !== undefined && !ALL_PRICE_UNITS.includes(p.priceUnit)) throw new Error('priceUnit');
  if (p.thicknessMm !== undefined && (!Number.isInteger(p.thicknessMm) || p.thicknessMm < 1 || p.thicknessMm > FIELD_LIMITS.thicknessMmMax)) throw new Error('thicknessMm');
  const data: Record<string, unknown> = {
    title: p.title,
    description: p.description,
    stoneCategory: p.stoneCategory,
    stoneName: p.stoneName || undefined,
    brand: p.brand,
    originType: p.originType,
    originCountry: p.originType === 'local' ? null : p.originCountry,
    originCity: p.originType === 'imported' ? null : p.originCity,
    form: p.form,
    finish: p.finish,
    priceType: p.priceType,
    priceAmount: onRequest ? null : p.priceAmount,
    priceUnit: onRequest ? null : p.priceUnit,
    thicknessMm: p.thicknessMm ?? null,
    sizeDescription: p.sizeDescription ?? null,
    availableQuantity: p.availableQuantity ?? null,
    city: p.city,
    applications: p.applications,
  };
  return {
    secondaryColour: null,
    ...data,
    ...productPatch(p, data),
    id: 'a'.repeat(24),
    refNumber: 'SM-1001',
    status: 'draft',
    rejectionReason: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as unknown as SellerListingBase;
};

describe('stone listing form — defaults', () => {
  it('starts like the web form, with nothing chosen and the seller city', () => {
    const f = emptyForm({ city: ' Rawalpindi ' });
    expect(f).toMatchObject({ productType: '', stoneCategory: '', originType: 'local', priceType: 'fixed', priceUnit: 'per_sqft', bagChoice: '50', city: 'Rawalpindi', applications: [] });
    expect(emptyForm(null).city).toBe('');
    expect(emptyForm().city).toBe('');
  });

  it('asks for the product type before anything else', () => {
    expect(validate(emptyForm())).toEqual({ productType: 'Choose what you are selling.' });
    expect(firstProblem(validate(emptyForm()))).toMatchObject({ field: 'productType', step: 'product' });
  });

  it('has a label for every price type and a wizard step for every field', () => {
    for (const t of PRICE_TYPES) expect(PRICE_TYPE_LABELS[t]).toBeTruthy();
    for (const f of FIELD_ORDER) expect(LISTING_FIELD_STEP[f]).toBeTruthy();
  });
});

describe('stone listing form — every product type', () => {
  it.each(PRODUCT_TYPES)('%s: a filled form is accepted by the API rules and round-trips', (t) => {
    const form = good(t);
    expect(validate(form)).toEqual({});
    const payload = payloadOf(form);
    expect(payload.productType).toBe(t);
    expect(payload.form).toBe(formForProductType(t));
    expect(payload.priceUnit).toBe(PRODUCT_RULES[t].units[0]);
    const stored = apiStores(payload);
    expect(sameForm(formFromRow(stored), form)).toBe(true);
    // Saving the loaded form again sends the same body.
    expect(payloadOf(formFromRow(stored))).toEqual(payload);
  });

  it.each(PRODUCT_TYPES)('%s: every price unit of the type is accepted, no other is', (t) => {
    for (const unit of ALL_PRICE_UNITS) {
      const form = withPriceUnit(good(t), unit);
      const fits = PRODUCT_RULES[t].units.includes(unit);
      expect(!validate(form).priceUnit).toBe(fits);
      if (fits) expect(() => apiStores(payloadOf(form))).not.toThrow();
      else expect(() => apiStores(payloadOf(form))).toThrow(ProductFieldError);
    }
  });

  it.each(PRODUCT_TYPES)('%s: only the fields of the type are sent', (t) => {
    const rules = PRODUCT_RULES[t];
    const p = payloadOf(good(t, { finish: 'honed', surface: 'polished', sizeRangesMm: ['0-2'], thicknessMm: '18', sizeDescription: '8×4 ft', applications: [...ALL_APPLICATIONS] }));
    expect('finish' in p).toBe(rules.finish);
    expect('surface' in p).toBe(rules.surface);
    expect('sizeRangesMm' in p).toBe(rules.sizeRanges);
    expect('thicknessMm' in p).toBe(rules.thickness);
    expect('sizeDescription' in p).toBe(rules.size);
    expect(p.applications.every((a) => usesFor(t).includes(a))).toBe(true);
    expect(p.applications).toHaveLength(usesFor(t).length);
    expect(() => apiStores(p)).not.toThrow();
  });

  it('does not offer "block" to a new listing but keeps it on one that is a block', () => {
    expect(NEW_LISTING_PRODUCT_TYPES).not.toContain('block');
    expect(formFromRow({ productType: null, form: 'block' }).productType).toBe('block');
    expect(formFromRow({ productType: null, form: 'tile' }).productType).toBe('tile');
    expect(formFromRow({}).productType).toBe('slab');
  });
});

describe('stone listing form — required fields follow PRODUCT_RULES', () => {
  it.each(PRODUCT_TYPES)('%s', (t) => {
    const rules = PRODUCT_RULES[t];
    const bare = validate(good(t, { stoneName: '', baseColour: '', finish: '', surface: '', sizeRangesMm: [] }));
    expect(!!bare.stoneName).toBe(rules.stoneName === 'required');
    expect(!!bare.baseColour).toBe(rules.colour === 'required');
    expect(!!bare.finish).toBe(rules.finish);
    expect(!!bare.surface).toBe(rules.surface);
    expect(!!bare.sizeRangesMm).toBe(rules.sizeRanges);
  });

  it('keeps the web form wording', () => {
    const e = validate(good('slab', { stoneCategory: '', stoneName: ' ', baseColour: '', title: '', finish: '', priceAmount: '', city: '' }));
    expect(e).toEqual({
      stoneCategory: 'Select a stone type',
      stoneName: 'Stone name is required',
      baseColour: 'Choose a colour.',
      title: 'Title is required',
      finish: 'Select a finish',
      priceAmount: 'Price is required',
      city: 'City is required',
    });
    expect(validate(good('chips', { surface: '', sizeRangesMm: [] }))).toEqual({ surface: 'Choose polished or unpolished.', sizeRangesMm: 'Choose at least one size range.' });
  });

  it('lets chips / powder / pebbles go without a stone name — the API files them under a generic one', () => {
    const form = good('chips', { stoneName: '' });
    expect(validate(form)).toEqual({});
    expect(apiStores(payloadOf(form)).stoneName).toBe('Marble Chips');
    expect(apiStores(payloadOf(good('powder', { stoneName: '', baseColour: '' }))).stoneName).toBe('Marble Powder');
  });

  it('reports problems in form order, earliest step first', () => {
    const errors = validate(good('slab', { city: '', title: '', stoneName: '' }));
    expect(firstProblem(errors)).toEqual({ field: 'stoneName', step: 'product', message: 'Stone name is required' });
    expect(firstError(errors)).toBe('Stone name is required');
    expect(stepsWithErrors(errors)).toEqual(['product', 'details', 'price']);
    expect(firstProblem({})).toBeNull();
    expect(stepsWithErrors({})).toEqual([]);
  });

  it('caps the text fields like the API', () => {
    expect(validate(good('slab', { title: 'x'.repeat(FIELD_LIMITS.title + 1) })).title).toBeTruthy();
    expect(validate(good('slab', { title: 'x'.repeat(FIELD_LIMITS.title) }))).toEqual({});
    expect(validate(good('slab', { stoneName: 'x'.repeat(FIELD_LIMITS.stoneName + 1) })).stoneName).toBeTruthy();
    expect(validate(good('slab', { description: 'x'.repeat(FIELD_LIMITS.description + 1) })).description).toBeTruthy();
    expect(validate(good('slab', { city: 'x'.repeat(FIELD_LIMITS.city + 1) })).city).toBeTruthy();
    expect(validate(good('slab', { sizeDescription: 'x'.repeat(FIELD_LIMITS.sizeDescription + 1) })).sizeDescription).toBeTruthy();
    expect(validate(good('slab', { availableQuantity: 'x'.repeat(FIELD_LIMITS.availableQuantity + 1) })).availableQuantity).toBeTruthy();
    expect(validate(good('slab', { originCity: 'x'.repeat(FIELD_LIMITS.originCity + 1) })).originCity).toBeTruthy();
  });

  it('takes thickness as an optional whole number inside the limit', () => {
    expect(validate(good('slab', { thicknessMm: '18' }))).toEqual({});
    expect(payloadOf(good('slab', { thicknessMm: '18' })).thicknessMm).toBe(18);
    expect(validate(good('slab', { thicknessMm: '0' })).thicknessMm).toBe('Enter a valid thickness');
    expect(validate(good('slab', { thicknessMm: '1.5' })).thicknessMm).toBeTruthy();
    expect(validate(good('slab', { thicknessMm: String(FIELD_LIMITS.thicknessMmMax + 1) })).thicknessMm).toBeTruthy();
    // A type without thickness ignores what was typed before the type changed.
    expect(validate(good('kerb', { thicknessMm: 'abc' }))).toEqual({});
  });
});

describe('stone listing form — price', () => {
  it.each(PRICE_TYPES)('%s', (priceType) => {
    const form = good('slab', { priceType });
    expect(validate(form)).toEqual({});
    const payload = payloadOf(form);
    const stored = apiStores(payload);
    if (priceType === 'on_request') {
      expect('priceAmount' in payload || 'priceUnit' in payload).toBe(false);
      expect(formatListingPrice(pricePreviewOf(form))).toBe('Price on request');
      expect(stored.priceAmount).toBeNull();
    } else {
      expect(payload).toMatchObject({ priceAmount: 450, priceUnit: 'per_sqft' });
      expect(formatListingPrice(pricePreviewOf(form))).toBe(priceType === 'negotiable' ? 'Rs 450/sq ft (negotiable)' : 'Rs 450/sq ft');
      expect(formatListingPrice(stored)).toBe(formatListingPrice(pricePreviewOf(form)));
    }
  });

  it('needs a whole price of at least 1 unless it is on request', () => {
    expect(validate(good('slab', { priceAmount: '' })).priceAmount).toBe('Price is required');
    expect(validate(good('slab', { priceAmount: '0' })).priceAmount).toBe('Enter a valid price');
    expect(validate(good('slab', { priceAmount: '12.5' })).priceAmount).toBeTruthy();
    expect(validate(good('slab', { priceAmount: 'abc' })).priceAmount).toBeTruthy();
    expect(payloadOf(good('slab', { priceAmount: '1,500' })).priceAmount).toBe(1500);
    expect(validate(good('slab', { priceAmount: '', priceType: 'on_request' }))).toEqual({});
  });

  it('sells by the bag with a bag weight, shown in the price', () => {
    const form = good('chips', { priceAmount: '950' });
    expect(form.priceUnit).toBe('per_bag');
    expect(payloadOf(form).bagWeightKg).toBe(50);
    expect(formatListingPrice(pricePreviewOf(form))).toBe('Rs 950 / bag (50 kg)');
    expect(payloadOf({ ...form, bagChoice: '25' }).bagWeightKg).toBe(25);

    const other = { ...form, bagChoice: 'other' as const, bagOther: '40' };
    expect(validate(other)).toEqual({});
    expect(payloadOf(other).bagWeightKg).toBe(40);
    const stored = apiStores(payloadOf(other));
    expect(stored.bagWeightKg).toBe(40);
    expect(formFromRow(stored)).toMatchObject({ bagChoice: 'other', bagOther: '40' });

    for (const bad of ['', '0', '2.5', String(BAG_WEIGHT_MAX_KG + 1)]) expect(validate({ ...form, bagChoice: 'other', bagOther: bad }).bagWeightKg).toBe(`Bag weight must be 1–${BAG_WEIGHT_MAX_KG} kg.`);
    expect(bagWeightOf({ bagChoice: 'other', bagOther: String(BAG_WEIGHT_MAX_KG) })).toBe(BAG_WEIGHT_MAX_KG);
  });

  it('sends no bag weight for another unit or a price on request', () => {
    const perKg = withPriceUnit(good('chips'), 'per_kg');
    expect('bagWeightKg' in payloadOf(perKg)).toBe(false);
    expect(apiStores(payloadOf(perKg)).bagWeightKg).toBeNull();
    const onRequest = good('chips', { priceType: 'on_request', bagChoice: 'other', bagOther: '' });
    expect(validate(onRequest)).toEqual({});
    expect('bagWeightKg' in payloadOf(onRequest)).toBe(false);
  });
});

describe('stone listing form — product type, colour and uses auto-fill', () => {
  it('takes the type’s own unit until the seller picks one that still fits', () => {
    const start = emptyForm();
    expect(withProductType(start, 'stairs').priceUnit).toBe('per_running_ft');
    expect(withProductType(withProductType(start, 'stairs'), 'chips').priceUnit).toBe('per_bag');
    const picked = withPriceUnit(withProductType(start, 'slab'), 'per_piece');
    expect(withProductType(picked, 'vanity').priceUnit).toBe('per_piece');
    expect(withProductType(picked, 'chips').priceUnit).toBe('per_bag');
  });

  it('pre-ticks the uses of the stone type until the seller touches them', () => {
    const slab = withCategory(withProductType(emptyForm(), 'slab'), 'granite');
    expect(slab.applications).toEqual(APPLICATION_SUGGESTIONS.granite);
    expect(withCategory(slab, 'onyx').applications).toEqual(APPLICATION_SUGGESTIONS.onyx);
    expect(withProductType(slab, 'chips').applications).toEqual([]);
    expect(withProductType(withProductType(slab, 'chips'), 'tile').applications).toEqual(APPLICATION_SUGGESTIONS.granite);

    const own = withApplications(slab, ['flooring', 'exterior']);
    expect(withCategory(own, 'onyx').applications).toEqual(['flooring', 'exterior']);
    expect(withProductType(own, 'chips').applications).toEqual(['flooring']);
    expect(withProductType(own, 'kerb').applications).toEqual([]);
  });

  it('fills the colour from the stone name until the seller picks one', () => {
    const start = withProductType(emptyForm(), 'slab');
    expect(withStoneName(start, 'Zi').baseColour).toBe('');
    expect(withStoneName(start, 'Ziarat White').baseColour).toBe('white');
    expect(withStoneName(withStoneName(start, 'Ziarat White'), 'Black Galaxy').baseColour).toBe('black');
    expect(withStoneName(withStoneName(start, 'Ziarat White'), 'Qwerty').baseColour).toBe('');

    const picked = withColour(withStoneName(start, 'Ziarat White'), 'cream');
    expect(withStoneName(picked, 'Black Galaxy').baseColour).toBe('cream');
    expect(withHubColour(picked, 'Ziarat White', 'grey').baseColour).toBe('cream');
  });

  it('lets the stone hub’s colour win — only for the name still in the field', () => {
    const typed = withStoneName(withProductType(emptyForm(), 'slab'), 'Qwerty ');
    expect(withHubColour(typed, 'Qwerty', 'beige').baseColour).toBe('beige');
    expect(withHubColour(typed, 'Qwert', 'beige')).toBe(typed);
    expect(withHubColour(typed, 'Qwerty', null)).toBe(typed);
    expect(withHubColour(typed, 'Qwerty', 'turquoise')).toBe(typed);
  });

  it('keeps a saved colour, and gives an old listing without one the colour of its name', () => {
    expect(formFromRow({ stoneName: 'Black Galaxy', baseColour: 'gold' })).toMatchObject({ baseColour: 'gold', touched: { colour: true, unit: true, uses: true } });
    expect(formFromRow({ stoneName: 'Black Galaxy', baseColour: null })).toMatchObject({ baseColour: 'black', touched: { colour: false } });
    expect(formFromRow({ stoneName: 'Black Galaxy', baseColour: 'not-a-colour' }).baseColour).toBe('black');
  });
});

describe('stone listing form — brand and origin', () => {
  it('shows the brand for manufactured tiles only, and clears it otherwise', () => {
    expect(brandVisible(good('slab'))).toBe(false);
    expect(brandVisible(good('tile'))).toBe(true);
    expect(brandVisible(good('slab', { stoneCategory: 'porcelain' }))).toBe(true);
    expect(payloadOf(good('tile', { brand: ' Master ' })).brand).toBe('Master');
    expect(payloadOf(good('slab', { brand: 'Master' })).brand).toBeNull();
    expect(payloadOf(good('tile', { brand: ' ' })).brand).toBeNull();
  });

  it('keeps only the origin field of the chosen origin', () => {
    const local = payloadOf(good('slab', { originType: 'local', originCity: ' Ziarat ', originCountry: 'Turkey' }));
    expect(local).toMatchObject({ originType: 'local', originCity: 'Ziarat', originCountry: null });
    const imported = payloadOf(good('slab', { originType: 'imported', originCity: 'Ziarat', originCountry: ' Turkey ' }));
    expect(imported).toMatchObject({ originType: 'imported', originCity: null, originCountry: 'Turkey' });
    expect(sameForm(formFromRow(apiStores(imported)), good('slab', { originType: 'imported', originCountry: 'Turkey' }))).toBe(true);
  });

  it('clears an emptied description and trims text', () => {
    expect(payloadOf(good('slab', { description: '  ' })).description).toBeNull();
    expect(payloadOf(good('slab', { description: ' Fresh lot. ', title: '  A  ', city: ' Lahore ' }))).toMatchObject({ description: 'Fresh lot.', title: 'A', city: 'Lahore' });
  });
});

describe('stone listing form — dirty check', () => {
  it('ignores the touched marks, sees every field', () => {
    const form = good('slab');
    expect(sameForm(form, withColour(form, 'white'))).toBe(true);
    expect(sameForm(form, withColour(form, 'cream'))).toBe(false);
    expect(sameForm(form, { ...form, sizeRangesMm: ['0-2'] })).toBe(false);
    expect(sameForm(form, { ...form, bagOther: '40' })).toBe(false);
  });

  it('reads every finish the schema knows', () => {
    for (const finish of STONE_FINISHES) expect(formFromRow({ finish }).finish).toBe(finish);
    expect(formFromRow({ finish: 'glossy' as never }).finish).toBe('');
  });
});

describe('stone listing — status rules', () => {
  it('offers what the API allows in each status', () => {
    expect(actionsFor('draft')).toEqual(['submit', 'archive', 'delete']);
    expect(actionsFor('rejected')).toEqual(['submit', 'archive', 'delete']);
    expect(actionsFor('pending_review')).toEqual(['archive', 'delete']);
    expect(actionsFor('approved_pending_encode')).toEqual(['archive', 'delete']);
    expect(actionsFor('active')).toEqual(['sold', 'archive', 'delete']);
    expect(actionsFor('sold')).toEqual(['unarchive', 'delete']);
    expect(actionsFor('archived')).toEqual(['unarchive', 'delete']);
  });

  it('knows when a save goes back to review and when Submit shows', () => {
    expect(['draft', 'pending_review', 'approved_pending_encode', 'active', 'rejected', 'sold', 'archived'].filter(saveSendsToReview)).toEqual(['active', 'rejected']);
    expect(['draft', 'pending_review', 'approved_pending_encode', 'active', 'rejected', 'sold', 'archived'].filter(canSubmit)).toEqual(['draft', 'rejected']);
    expect(canSubmit(null)).toBe(true);
  });

  it('reports a failed video only when no other video stands', () => {
    expect(failedVideoReason(null)).toBeNull();
    expect(failedVideoReason([{ type: 'image' }, { type: 'video', processingStatus: 'ready' }])).toBeNull();
    expect(failedVideoReason([{ type: 'video', processingStatus: 'failed' }])).toBe('Video failed to process — remove it and upload again.');
    expect(failedVideoReason([{ type: 'video', processingStatus: 'failed' }, { type: 'video', processingStatus: 'processing' }])).toBeNull();
  });

  it('shares the buyer site’s listing path', () => {
    expect(publicListingPath({ id: 'a'.repeat(24), stoneName: 'Ziarat White', stoneCategory: 'marble', city: 'Rawalpindi(Westridge)' })).toBe(`/listing/ziarat-white-marble-rawalpindiwestridge-${'a'.repeat(24)}`);
  });
});
