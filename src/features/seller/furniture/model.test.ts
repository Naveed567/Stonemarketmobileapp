import {
  FURNITURE_CATEGORIES,
  FURNITURE_FINISHES,
  FURNITURE_LIMITS,
  FURNITURE_ORIGIN_TYPES,
  FURNITURE_PRICE_TYPES,
  furnitureAvailability,
  furniturePriceLabel,
  publicFurniturePath,
} from '@shared/furniture-schema';

import {
  FURNITURE_PRICE_TYPE_LABELS,
  actionsFor,
  canSubmit,
  emptyForm,
  failedVideoReason,
  firstError,
  formFromRow,
  payloadOf,
  sameForm,
  saveSendsToReview,
  validate,
  type FurnitureForm,
} from './model';
import type { FurnitureBase, FurniturePayload } from './types';

const good = (over: Partial<FurnitureForm> = {}): FurnitureForm => ({
  ...emptyForm({ city: 'Lahore' }),
  title: 'Onyx centre table, 4 ft round',
  stoneUsed: 'Green onyx',
  priceAmount: '45000',
  ...over,
});

/** What the API stores for a payload (the fields the form reads back). */
const rowOf = (p: FurniturePayload): FurnitureBase => ({
  ...p,
  id: 'a'.repeat(24),
  refNumber: 'FD-1001',
  status: 'draft',
  rejectionReason: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

/** The API's own checks (`furnitureBody` + `assertComplete`), restated on a payload. */
const apiAccepts = (p: FurniturePayload): boolean => {
  const whole = (n: number | null, min: number, max?: number) => n === null || (Number.isInteger(n) && n >= min && (max === undefined || n <= max));
  const L = FURNITURE_LIMITS;
  return (
    !!p.title &&
    p.title.length <= L.titleMax &&
    FURNITURE_CATEGORIES.includes(p.category) &&
    !!p.stoneUsed &&
    p.stoneUsed.length <= L.stoneUsedMax &&
    !!p.city &&
    p.city.length <= 80 &&
    (p.finish === null || FURNITURE_FINISHES.includes(p.finish)) &&
    FURNITURE_PRICE_TYPES.includes(p.priceType) &&
    FURNITURE_ORIGIN_TYPES.includes(p.originType) &&
    whole(p.lengthCm, 1, L.maxDimensionCm) &&
    whole(p.widthCm, 1, L.maxDimensionCm) &&
    whole(p.heightCm, 1, L.maxDimensionCm) &&
    whole(p.weightKg, 1, L.maxWeightKg) &&
    whole(p.priceAmount, 1) &&
    whole(p.quantity, 0, L.maxQuantity) &&
    whole(p.leadTimeDays, 1, L.maxLeadTimeDays) &&
    (p.priceType === 'on_request' || p.priceAmount !== null) &&
    (!p.madeToOrder || p.leadTimeDays !== null) &&
    (p.madeToOrder || p.isSample || p.quantity >= 1)
  );
};

describe('furniture form — defaults', () => {
  it('starts like the web form, with the seller city', () => {
    const f = emptyForm({ city: ' Rawalpindi ' });
    expect(f).toMatchObject({ category: 'dining_table', priceType: 'fixed', quantity: '1', madeToOrder: false, isSample: false, originType: 'local', city: 'Rawalpindi' });
    expect(emptyForm(null).city).toBe('');
    expect(emptyForm().city).toBe('');
  });

  it('has a label for every price type', () => {
    for (const t of FURNITURE_PRICE_TYPES) expect(FURNITURE_PRICE_TYPE_LABELS[t]).toBeTruthy();
  });
});

describe('furniture form — every category', () => {
  it.each(FURNITURE_CATEGORIES)('%s gives a payload the API accepts and round-trips', (category) => {
    const form = good({ category });
    expect(validate(form)).toEqual({});
    const payload = payloadOf(form);
    expect(payload.category).toBe(category);
    expect(apiAccepts(payload)).toBe(true);
    expect(sameForm(formFromRow(rowOf(payload)), form)).toBe(true);
  });
});

describe('furniture form — price', () => {
  it.each(FURNITURE_PRICE_TYPES)('%s', (priceType) => {
    const form = good({ priceType });
    const payload = payloadOf(form);
    expect(validate(form)).toEqual({});
    expect(apiAccepts(payload)).toBe(true);
    if (priceType === 'on_request') {
      expect(payload.priceAmount).toBeNull();
      expect(furniturePriceLabel(payload)).toBe('Price on inquiry');
    } else {
      expect(payload.priceAmount).toBe(45000);
      expect(furniturePriceLabel(payload)).toBe(priceType === 'negotiable' ? 'Rs 45,000 per piece (negotiable)' : 'Rs 45,000 per piece');
    }
  });

  it('needs a price unless it is on inquiry', () => {
    expect(validate(good({ priceAmount: '' })).priceAmount).toBe('Enter a price per piece, or choose price on inquiry.');
    expect(validate(good({ priceAmount: '', priceType: 'negotiable' })).priceAmount).toBeTruthy();
    expect(validate(good({ priceAmount: '', priceType: 'on_request' }))).toEqual({});
  });

  it('refuses a price that is not a whole number of at least 1', () => {
    expect(validate(good({ priceAmount: '0' })).priceAmount).toBeTruthy();
    expect(validate(good({ priceAmount: '12.5' })).priceAmount).toBeTruthy();
    expect(validate(good({ priceAmount: 'abc' })).priceAmount).toBeTruthy();
    expect(payloadOf(good({ priceAmount: '45,000' })).priceAmount).toBe(45000);
  });

  it('drops a typed price when the seller switches to on inquiry', () => {
    expect(payloadOf(good({ priceType: 'on_request', priceAmount: '999' })).priceAmount).toBeNull();
  });
});

describe('furniture form — stock, made to order, sample', () => {
  it('needs at least one piece in stock', () => {
    expect(validate(good({ quantity: '0' })).quantity).toBe('Quantity in stock must be at least 1, or mark the piece made to order.');
    expect(validate(good({ quantity: '' })).quantity).toBeTruthy();
    expect(payloadOf(good({ quantity: '' })).quantity).toBe(0);
  });

  it('allows no stock for a made-to-order piece, with a lead time', () => {
    const form = good({ quantity: '0', madeToOrder: true, leadTimeDays: '21' });
    expect(validate(form)).toEqual({});
    const payload = payloadOf(form);
    expect(payload).toMatchObject({ quantity: 0, madeToOrder: true, leadTimeDays: 21 });
    expect(apiAccepts(payload)).toBe(true);
    expect(furnitureAvailability(payload)).toBe('Made to order · 21-day lead time');
  });

  it('needs the lead time of a made-to-order piece, inside the limit', () => {
    expect(validate(good({ madeToOrder: true })).leadTimeDays).toBe('Lead time (days) is required for made-to-order pieces.');
    expect(validate(good({ madeToOrder: true, leadTimeDays: '0' })).leadTimeDays).toBeTruthy();
    expect(validate(good({ madeToOrder: true, leadTimeDays: String(FURNITURE_LIMITS.maxLeadTimeDays + 1) })).leadTimeDays).toBeTruthy();
    expect(validate(good({ madeToOrder: true, leadTimeDays: String(FURNITURE_LIMITS.maxLeadTimeDays) }))).toEqual({});
  });

  it('clears a lead time that is no longer made to order', () => {
    const form = good({ madeToOrder: false, leadTimeDays: '14' });
    expect(validate(form)).toEqual({});
    expect(payloadOf(form).leadTimeDays).toBeNull();
  });

  it('allows no stock for a sample / showpiece', () => {
    const form = good({ quantity: '0', isSample: true });
    expect(validate(form)).toEqual({});
    expect(apiAccepts(payloadOf(form))).toBe(true);
  });

  it('caps the stock', () => {
    expect(validate(good({ quantity: String(FURNITURE_LIMITS.maxQuantity) }))).toEqual({});
    expect(validate(good({ quantity: String(FURNITURE_LIMITS.maxQuantity + 1) })).quantity).toBeTruthy();
    expect(validate(good({ quantity: '1.5' })).quantity).toBeTruthy();
  });
});

describe('furniture form — dimensions and text', () => {
  it('takes dimensions and weight as optional whole numbers', () => {
    const form = good({ lengthCm: '120', widthCm: '', heightCm: '45', weightKg: '80' });
    expect(validate(form)).toEqual({});
    const payload = payloadOf(form);
    expect(payload).toMatchObject({ lengthCm: 120, widthCm: null, heightCm: 45, weightKg: 80 });
    expect(sameForm(formFromRow(rowOf(payload)), form)).toBe(true);
  });

  it('refuses dimensions outside the shared limits', () => {
    const over = String(FURNITURE_LIMITS.maxDimensionCm + 1);
    expect(validate(good({ lengthCm: '0' })).lengthCm).toBeTruthy();
    expect(validate(good({ widthCm: over })).widthCm).toBeTruthy();
    expect(validate(good({ heightCm: '12.5' })).heightCm).toBeTruthy();
    expect(validate(good({ weightKg: String(FURNITURE_LIMITS.maxWeightKg + 1) })).weightKg).toBeTruthy();
    expect(validate(good({ lengthCm: String(FURNITURE_LIMITS.maxDimensionCm), weightKg: String(FURNITURE_LIMITS.maxWeightKg) }))).toEqual({});
  });

  it('needs title, stone and city — the web messages', () => {
    const errors = validate(good({ title: '  ', stoneUsed: '', city: ' ' }));
    expect(errors).toMatchObject({ title: 'Title is required.', stoneUsed: 'Stone used is required.', city: 'City is required.' });
    expect(firstError(errors)).toBe('Title is required.');
    expect(firstError({})).toBeNull();
  });

  it('keeps text inside the shared limits', () => {
    expect(validate(good({ title: 'x'.repeat(FURNITURE_LIMITS.titleMax + 1) })).title).toBeTruthy();
    expect(validate(good({ stoneUsed: 'x'.repeat(FURNITURE_LIMITS.stoneUsedMax + 1) })).stoneUsed).toBeTruthy();
    expect(validate(good({ colour: 'x'.repeat(FURNITURE_LIMITS.colourMax + 1) })).colour).toBeTruthy();
    expect(validate(good({ description: 'x'.repeat(FURNITURE_LIMITS.descriptionMax + 1) })).description).toBeTruthy();
    expect(validate(good({ title: 'x'.repeat(FURNITURE_LIMITS.titleMax), description: 'x'.repeat(FURNITURE_LIMITS.descriptionMax) }))).toEqual({});
  });

  it('trims text and sends null for empty optional fields', () => {
    const payload = payloadOf(good({ title: '  Vase ', colour: '  ', description: ' ', finish: '', city: ' Lahore (Township) ' }));
    expect(payload).toMatchObject({ title: 'Vase', colour: null, description: null, finish: null, city: 'Lahore (Township)' });
  });

  it.each(FURNITURE_FINISHES)('finish %s round-trips', (finish) => {
    const form = good({ finish });
    expect(payloadOf(form).finish).toBe(finish);
    expect(formFromRow(rowOf(payloadOf(form))).finish).toBe(finish);
  });

  it.each(FURNITURE_ORIGIN_TYPES)('origin %s round-trips', (originType) => {
    const form = good({ originType });
    expect(apiAccepts(payloadOf(form))).toBe(true);
    expect(formFromRow(rowOf(payloadOf(form))).originType).toBe(originType);
  });
});

describe('furniture form — reading a row', () => {
  it('survives a sparse or odd row', () => {
    const f = formFromRow({ title: 'Lamp', category: 'not-a-category' as never, finish: 'glossy' as never, priceType: null as never, quantity: 0 });
    expect(f).toMatchObject({ title: 'Lamp', category: 'dining_table', finish: '', priceType: 'fixed', quantity: '0', originType: 'local', city: '' });
  });

  it('full round trip: form → payload → row → form', () => {
    const form = good({
      category: 'fountain',
      description: 'Three tiers, hand carved.',
      lengthCm: '150',
      widthCm: '150',
      heightCm: '210',
      weightKg: '900',
      finish: 'honed',
      colour: 'White',
      priceType: 'negotiable',
      priceAmount: '380000',
      quantity: '2',
      madeToOrder: true,
      leadTimeDays: '30',
      isSample: true,
      originType: 'imported',
      city: 'Karachi (Clifton)',
    });
    expect(validate(form)).toEqual({});
    expect(formFromRow(rowOf(payloadOf(form)))).toEqual(form);
  });
});

describe('furniture — status rules (the controller)', () => {
  it('a save of a live or rejected piece goes back to review', () => {
    expect(saveSendsToReview('active')).toBe(true);
    expect(saveSendsToReview('rejected')).toBe(true);
    for (const s of ['draft', 'pending_review', 'approved_pending_encode', 'sold', 'archived', null]) expect(saveSendsToReview(s)).toBe(false);
  });

  it('submit is for drafts and rejected pieces', () => {
    expect(canSubmit(null)).toBe(true);
    expect(canSubmit('draft')).toBe(true);
    expect(canSubmit('rejected')).toBe(true);
    for (const s of ['pending_review', 'approved_pending_encode', 'active', 'sold', 'archived']) expect(canSubmit(s)).toBe(false);
  });

  it('row actions per status', () => {
    expect(actionsFor('draft')).toEqual(['submit', 'archive', 'delete']);
    expect(actionsFor('rejected')).toEqual(['submit', 'archive', 'delete']);
    expect(actionsFor('pending_review')).toEqual(['archive', 'delete']);
    expect(actionsFor('approved_pending_encode')).toEqual(['archive', 'delete']);
    expect(actionsFor('active')).toEqual(['sold', 'archive', 'delete']);
    expect(actionsFor('sold')).toEqual(['unarchive', 'delete']);
    expect(actionsFor('archived')).toEqual(['unarchive', 'delete']);
  });

  it('reads the reason of a failed video', () => {
    expect(failedVideoReason(null)).toBeNull();
    expect(failedVideoReason([{ type: 'video', processingStatus: 'ready' }, { type: 'image' }])).toBeNull();
    expect(failedVideoReason([{ type: 'video', processingStatus: 'failed', failureReason: 'Too long' }])).toBe('Too long');
    expect(failedVideoReason([{ type: 'video', processingStatus: 'failed' }])).toMatch(/failed to process/);
  });

  it('the share link is the buyer site path', () => {
    expect(publicFurniturePath({ id: 'a'.repeat(24), title: 'Onyx centre table', city: 'Lahore (Township)' })).toBe(`/furniture/onyx-centre-table-lahore-${'a'.repeat(24)}`);
  });
});
