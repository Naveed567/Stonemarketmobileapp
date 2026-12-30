import {
  BLOCK_CURRENCIES,
  BLOCK_GRADES,
  BLOCK_LIMITS,
  BLOCK_PRICE_BASES,
  BLOCK_STONE_TYPES,
  BLOCK_TERMS_OPTIONS,
  blockCurrenciesFor,
  directionForCountry,
  formatBlockDims,
  formatBlockPrice,
} from '@shared/blocks-schema';
import { blockExamples, blockFormProblems, blockFormRule } from '@shared/blocks-schema/form-rules';
import { COUNTRY_CODES } from '@shared/seller-schema';

import {
  BLOCK_RANGES,
  BLOCK_TABS,
  canSubmit,
  countByTab,
  currencyChoices,
  directionNote,
  directionOf,
  emptyForm,
  examplesFor,
  failedVideoReason,
  formDimsText,
  formFromRow,
  formPriceText,
  gradeOptions,
  inTab,
  originCountryOptions,
  payloadOf,
  priceBasisOptions,
  priceText,
  ruleOf,
  saveSendsToReview,
  stoneTypeOptions,
  termsOptions,
  validate,
  type BlockForm,
  type BlockPayload,
} from './model';
import { publicBlockPath } from './public-path';
import type { BlockRow } from './types';

/** A lot that passes: price on request, FOB with a port. */
const filled = (over: Partial<BlockForm> = {}): BlockForm => ({ ...emptyForm({ country: 'TR' }), title: 'Afyon White blocks', stoneName: 'Afyon White', port: 'Izmir', ...over });

/** What the API stores and sends back for a body (`createBlock` / `updateBlock`). */
const rowOf = (body: BlockPayload, over: Partial<BlockRow> = {}): BlockRow => ({
  id: '6b2112885b42e82c9e373ea2',
  refNumber: 'BL-1002',
  status: 'draft',
  rejectionReason: null,
  createdAt: '2026-12-15T10:12:24.595Z',
  updatedAt: '2026-12-15T10:12:24.595Z',
  media: [],
  coverUrl: null,
  port: null,
  ...body,
  ...over,
});

describe('block form — defaults and the seller country', () => {
  it('starts as the web form does; the quarry country starts at the seller country', () => {
    expect(emptyForm({ country: 'TR' })).toMatchObject({ stoneType: 'marble', grade: 'commercial', originCountry: 'TR', blocksAvailable: '1', minOrderBlocks: '1', priceBasis: 'per_tonne', currency: 'USD', terms: 'fob', priceAmount: '' });
    expect(emptyForm({ country: 'pk' }).originCountry).toBe('PK');
    expect(emptyForm(null).originCountry).toBe('PK');
    expect(emptyForm({ country: 'ZZ' }).originCountry).toBe('TR');
  });

  it('direction and currencies come from the shared rules', () => {
    for (const country of ['PK', 'pk', 'TR', 'IT', null, undefined]) {
      expect(directionOf(country)).toBe(directionForCountry(country));
      expect(currencyChoices(country)).toEqual(blockCurrenciesFor(country));
    }
    expect(directionOf('PK')).toBe('export');
    expect(directionOf('TR')).toBe('import');
    expect(directionNote('PK')).toContain('Pakistani lot');
    expect(directionNote('TR')).toContain('imported lot');
  });

  it('a seller abroad cannot price in PKR; a Pakistani seller may use both', () => {
    expect(validate(filled({ currency: 'PKR' }), 'TR').currency).toBe('Suppliers outside Pakistan quote in USD');
    for (const currency of BLOCK_CURRENCIES) expect(validate(filled({ currency }), 'PK').currency).toBeUndefined();
  });

  it('Pakistan is a quarry country only for a Pakistani seller', () => {
    expect(originCountryOptions('PK').map((o) => o.value)).toContain('PK');
    expect(originCountryOptions('TR').map((o) => o.value)).not.toContain('PK');
    for (const o of originCountryOptions('PK')) expect(COUNTRY_CODES).toContain(o.value);
  });

  it('options are the shared lists', () => {
    expect(stoneTypeOptions.map((o) => o.value)).toEqual([...BLOCK_STONE_TYPES]);
    expect(gradeOptions.map((o) => o.value)).toEqual([...BLOCK_GRADES]);
    expect(priceBasisOptions.map((o) => o.value)).toEqual([...BLOCK_PRICE_BASES]);
    expect(termsOptions.map((o) => o.value)).toEqual([...BLOCK_TERMS_OPTIONS]);
  });
});

describe('block form — the shared form rules', () => {
  it('follows `blockFormRule` for every terms × basis × priced combination', () => {
    for (const terms of BLOCK_TERMS_OPTIONS)
      for (const priceBasis of BLOCK_PRICE_BASES)
        for (const priceAmount of ['', '320']) {
          const form = filled({ terms, priceBasis, priceAmount, port: '', lengthCm: '', widthCm: '', heightCm: '', avgWeightTonnes: '' });
          const rule = blockFormRule(form);
          expect(ruleOf(form)).toEqual(rule);
          const errors = validate(form, 'TR');
          expect(!!errors.port).toBe(rule.port === 'required');
          expect(!!errors.avgWeightTonnes).toBe(rule.weight === 'required');
          for (const key of ['lengthCm', 'widthCm', 'heightCm'] as const) expect(!!errors[key]).toBe(rule.dims === 'required');
          // Everything the shared check flags, the form flags too.
          for (const key of Object.keys(blockFormProblems(form))) expect(errors[key as keyof BlockForm]).toBeTruthy();
        }
  });

  it('FOB needs a port; EXW hides it and does not send it', () => {
    expect(validate(filled({ terms: 'fob', port: ' ' }), 'TR').port).toBe('FOB terms need a loading port.');
    const exw = filled({ terms: 'exw', port: 'Izmir' });
    expect(validate(exw, 'TR')).toEqual({});
    expect('port' in payloadOf(exw)).toBe(false);
    expect(payloadOf(filled({ terms: 'fob', port: ' Izmir ' })).port).toBe('Izmir');
  });

  it('a price per tonne needs the weight, a price per m³ needs the size', () => {
    expect(validate(filled({ priceAmount: '320', priceBasis: 'per_tonne' }), 'TR')).toEqual({ avgWeightTonnes: 'Needed to price per tonne.' });
    expect(validate(filled({ priceAmount: '320', priceBasis: 'per_tonne', avgWeightTonnes: '18' }), 'TR')).toEqual({});
    expect(validate(filled({ priceAmount: '900', priceBasis: 'per_m3' }), 'TR')).toEqual({ lengthCm: 'Needed to price per m³.', widthCm: 'Needed to price per m³.', heightCm: 'Needed to price per m³.' });
    expect(validate(filled({ priceAmount: '900', priceBasis: 'per_m3', lengthCm: '280', widthCm: '160', heightCm: '150' }), 'TR')).toEqual({});
  });

  it('placeholders follow the quarry country', () => {
    for (const originCountry of ['PK', 'TR', 'IT', 'BR']) expect(examplesFor({ originCountry })).toEqual(blockExamples(originCountry));
  });
});

describe('block form — ranges (the API rules)', () => {
  it('required text and lengths', () => {
    expect(validate(filled({ title: '  ' }), 'TR').title).toBe('Title is required.');
    expect(validate(filled({ stoneName: '' }), 'TR').stoneName).toBe('Stone name is required.');
    expect(validate(filled({ title: 'x'.repeat(BLOCK_LIMITS.titleMax + 1) }), 'TR').title).toBeTruthy();
    expect(validate(filled({ title: 'x'.repeat(BLOCK_LIMITS.titleMax) }), 'TR').title).toBeUndefined();
    expect(validate(filled({ stoneName: 'x'.repeat(BLOCK_RANGES.stoneNameMax + 1) }), 'TR').stoneName).toBeTruthy();
    expect(validate(filled({ quarry: 'x'.repeat(BLOCK_LIMITS.quarryMax + 1) }), 'TR').quarry).toBeTruthy();
    expect(validate(filled({ port: 'x'.repeat(BLOCK_LIMITS.portMax + 1) }), 'TR').port).toBeTruthy();
    expect(validate(filled({ description: 'x'.repeat(BLOCK_LIMITS.descriptionMax + 1) }), 'TR').description).toBeTruthy();
    expect(validate(filled({ originCountry: 'ZZ' }), 'TR').originCountry).toBeTruthy();
  });

  it('size: whole cm 10–2000, all three or none', () => {
    expect(validate(filled({ lengthCm: '280' }), 'TR')).toMatchObject({ widthCm: 'Enter all three: length, width and height.', heightCm: 'Enter all three: length, width and height.' });
    expect(validate(filled({ lengthCm: '9', widthCm: '160', heightCm: '150' }), 'TR').lengthCm).toBeTruthy();
    expect(validate(filled({ lengthCm: '2001', widthCm: '160', heightCm: '150' }), 'TR').lengthCm).toBeTruthy();
    expect(validate(filled({ lengthCm: '28.5', widthCm: '160', heightCm: '150' }), 'TR').lengthCm).toBeTruthy();
    expect(validate(filled({ lengthCm: '10', widthCm: '2000', heightCm: '150' }), 'TR')).toEqual({});
  });

  it('weight, counts, lead time, price', () => {
    expect(validate(filled({ avgWeightTonnes: '0' }), 'TR').avgWeightTonnes).toBeTruthy();
    expect(validate(filled({ avgWeightTonnes: '100.5' }), 'TR').avgWeightTonnes).toBeTruthy();
    expect(validate(filled({ avgWeightTonnes: '18.5' }), 'TR').avgWeightTonnes).toBeUndefined();
    expect(validate(filled({ blocksAvailable: '0' }), 'TR').blocksAvailable).toBeTruthy();
    expect(validate(filled({ blocksAvailable: '5', minOrderBlocks: '6' }), 'TR').minOrderBlocks).toBe('Minimum order cannot exceed the blocks available.');
    expect(validate(filled({ blocksAvailable: '5', minOrderBlocks: '5' }), 'TR')).toEqual({});
    expect(validate(filled({ leadTimeDays: '0' }), 'TR').leadTimeDays).toBeTruthy();
    expect(validate(filled({ leadTimeDays: String(BLOCK_RANGES.leadTimeMaxDays + 1) }), 'TR').leadTimeDays).toBeTruthy();
    expect(validate(filled({ leadTimeDays: '30' }), 'TR').leadTimeDays).toBeUndefined();
    for (const priceAmount of ['0', '12.5', 'abc', '-5']) expect(validate(filled({ priceAmount, avgWeightTonnes: '18' }), 'TR').priceAmount).toBeTruthy();
  });
});

describe('block form — price and size text', () => {
  it('uses the shared formatters', () => {
    expect(formPriceText(filled())).toBe('Price on request');
    expect(formPriceText(filled({ priceAmount: '320' }))).toBe(formatBlockPrice(320, 'per_tonne', 'fob', 'Izmir', 'USD'));
    expect(formPriceText(filled({ priceAmount: '320' }))).toBe('USD 320 / tonne · FOB Izmir');
    expect(formPriceText(filled({ priceAmount: '45,000', currency: 'PKR', terms: 'exw' }))).toBe('PKR 45,000 / tonne · EXW quarry');
    expect(priceText({ priceAmount: 900, priceBasis: 'per_m3', terms: 'exw', port: null, currency: null })).toBe(formatBlockPrice(900, 'per_m3', 'exw', null, 'USD'));
    expect(formDimsText(filled())).toBeNull();
    expect(formDimsText(filled({ lengthCm: '280', widthCm: '160', heightCm: '150' }))).toBe(formatBlockDims(280, 160, 150));
  });
});

describe('block form — round trip', () => {
  const full = filled({
    title: '  Afyon White blocks, 8 pcs  ',
    stoneName: 'Afyon White',
    stoneType: 'marble',
    originCountry: 'TR',
    quarry: 'İscehisar',
    grade: 'a',
    lengthCm: '280',
    widthCm: '160',
    heightCm: '150',
    avgWeightTonnes: '18.5',
    blocksAvailable: '8',
    priceAmount: '320',
    priceBasis: 'per_tonne',
    currency: 'USD',
    terms: 'fob',
    port: 'Izmir',
    minOrderBlocks: '2',
    leadTimeDays: '30',
    description: 'Consistent colour.',
  });

  it('form → payload → row → form', () => {
    expect(validate(full, 'TR')).toEqual({});
    const body = payloadOf(full);
    const back = formFromRow(rowOf(body));
    expect(back).toEqual({ ...full, title: 'Afyon White blocks, 8 pcs' });
    expect(payloadOf(back)).toEqual(body);
  });

  it('holds for every stone type, grade, basis and terms', () => {
    for (const stoneType of BLOCK_STONE_TYPES)
      for (const grade of BLOCK_GRADES)
        for (const priceBasis of BLOCK_PRICE_BASES)
          for (const terms of BLOCK_TERMS_OPTIONS) {
            const form = { ...full, title: 'Lot', stoneType, grade, priceBasis, terms, port: terms === 'fob' ? 'Izmir' : '' };
            expect(validate(form, 'TR')).toEqual({});
            expect(formFromRow(rowOf(payloadOf(form)))).toEqual(form);
          }
  });

  it('empty optional fields clear with null; empty counts mean 1; direction is never sent', () => {
    const body = payloadOf(filled({ blocksAvailable: '', minOrderBlocks: '' }));
    for (const key of ['quarry', 'lengthCm', 'widthCm', 'heightCm', 'avgWeightTonnes', 'priceAmount', 'leadTimeDays', 'description'] as const) expect(body[key]).toBeNull();
    expect(body).toMatchObject({ blocksAvailable: 1, minOrderBlocks: 1 });
    expect('direction' in body).toBe(false);
  });

  it('reads a sparse old row without throwing', () => {
    expect(formFromRow({ title: 'Old', stoneType: 'nope', grade: undefined, currency: null, terms: 'cif' })).toMatchObject({ title: 'Old', stoneType: 'marble', grade: 'commercial', currency: 'USD', terms: 'fob', originCountry: 'TR', blocksAvailable: '1' });
  });
});

describe('blocks — status behaviour, tabs, public path', () => {
  const statuses = ['draft', 'pending_review', 'active', 'rejected', 'archived'] as const;

  it('saving a live or rejected lot sends it to review; submit only from draft / rejected', () => {
    expect(statuses.filter((s) => saveSendsToReview(s))).toEqual(['active', 'rejected']);
    expect(statuses.filter((s) => canSubmit(s))).toEqual(['draft', 'rejected']);
    expect(canSubmit(null)).toBe(true);
  });

  it('tabs count every status once', () => {
    const rows = [{ status: 'draft' }, { status: 'active' }, { status: 'active' }, { status: 'archived' }, { status: 'rejected' }, { status: 'pending_review' }];
    expect(countByTab(rows)).toEqual({ all: 6, active: 2, pending_review: 1, draft: 1, rejected: 1, archived: 1 });
    expect(BLOCK_TABS.map((t) => t.key)).toEqual(['all', 'active', 'pending_review', 'draft', 'rejected', 'archived']);
    expect(inTab('active', 'all')).toBe(true);
    expect(inTab('active', 'draft')).toBe(false);
  });

  it('shows the reason of a failed video', () => {
    expect(failedVideoReason({ media: [] })).toBeNull();
    expect(failedVideoReason({ media: [{ id: 'v', type: 'video', url: '', processingStatus: 'failed', failureReason: 'Video is 7 min — the limit is 5 min.' }] })).toBe('Video is 7 min — the limit is 5 min.');
    expect(failedVideoReason({ media: [{ id: 'v', type: 'video', url: '', processingStatus: 'ready' }] })).toBeNull();
  });

  it('builds the buyer-site path like the API (`blockPath`)', () => {
    expect(publicBlockPath({ id: '6b2112885b42e82c9e373ea2', title: 'Afyon White — Grade A!', originCountry: 'TR' })).toBe('/blocks/afyon-white-grade-a-tr-6b2112885b42e82c9e373ea2');
    expect(publicBlockPath({ id: 'abc', title: 'بلاک', originCountry: '' })).toBe('/blocks/block-abc');
  });
});
