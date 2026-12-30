import {
  blockCountText,
  blockCountryOptions,
  blockDealNote,
  blockFeedQuery,
  blockFilterChips,
  blockFilterCount,
  blockKind,
  blockOrigin,
  blockPrice,
  blockQuoteBody,
  blockQuoteProblems,
  blockSellerLabel,
  blockSlug,
  blockSpecs,
  blockStockLine,
  emptyQuoteForm,
  leadListingLine,
  leadTargetText,
  parseBlockFilters,
  stepBlocks,
  targetPriceUnit,
  withoutBlockFilter,
} from './model';
import type { PublicBlock } from './types';

const lot: PublicBlock = {
  id: 'a'.repeat(24),
  refNumber: 'IM-1042',
  title: 'Afyon White marble blocks',
  stoneName: 'Afyon White',
  stoneType: 'marble',
  originCountry: 'TR',
  direction: 'import',
  currency: 'USD',
  location: 'Izmir',
  quarry: 'Afyon',
  grade: 'a',
  lengthCm: 280,
  widthCm: 160,
  heightCm: 150,
  avgWeightTonnes: 18,
  blocksAvailable: 12,
  priceAmount: 320,
  priceBasis: 'per_tonne',
  terms: 'fob',
  port: 'Izmir',
  minOrderBlocks: 2,
  leadTimeDays: 30,
  description: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  coverUrl: null,
  path: `/blocks/afyon-white-marble-blocks-tr-${'a'.repeat(24)}`,
  media: [],
  seller: { businessName: 'Hidden Co', city: 'Izmir', country: 'TR' },
};

describe('block filters', () => {
  it('reads the site URL and drops unknown values', () => {
    expect(parseBlockFilters({ stoneType: 'marble', origin: 'abroad', country: 'it', city: ' Quetta ', grade: 'a', terms: 'fob', q: ' ziarat ' })).toEqual({
      q: 'ziarat',
      stoneType: 'marble',
      origin: 'abroad',
      country: 'IT',
      city: 'Quetta',
      grade: 'a',
      terms: 'fob',
    });
    expect(parseBlockFilters({ stoneType: 'wood', grade: 'z', terms: 'cif', origin: 'mars' })).toEqual({});
  });

  it('handles the two-level origin', () => {
    expect(parseBlockFilters({ origin: 'pk' })).toEqual({ origin: 'pk' });
    expect(parseBlockFilters({ origin: 'TR' })).toEqual({ origin: 'abroad', country: 'TR' }); // first-release links
    expect(parseBlockFilters({ country: 'PK' })).toEqual({});
    expect(parseBlockFilters({ origin: 'pk', country: 'IT' })).toEqual({ origin: 'abroad', country: 'IT' });
    expect(parseBlockFilters({ origin: ['abroad', 'pk'] })).toEqual({ origin: 'abroad' });
  });

  it('builds the feed query', () => {
    expect(blockFeedQuery({})).toEqual({});
    expect(blockFeedQuery({ q: ' onyx ', origin: 'abroad', country: 'IT', grade: 'b', terms: 'exw', stoneType: 'onyx', city: 'Karachi' })).toEqual({
      q: 'onyx',
      origin: 'abroad',
      country: 'IT',
      grade: 'b',
      terms: 'exw',
      stoneType: 'onyx',
      city: 'Karachi',
    });
  });

  it('counts, labels and removes chips', () => {
    const f = { origin: 'abroad' as const, country: 'TR', grade: 'a' as const, q: 'white' };
    expect(blockFilterCount(f)).toBe(3);
    expect(blockFilterChips(f).map((c) => c.key)).toEqual(['origin', 'grade']);
    expect(blockFilterChips(f)[0]!.label).toContain('Tur');
    expect(blockFilterChips({ origin: 'pk' })).toEqual([{ key: 'origin', label: 'Pakistan' }]);
    expect(withoutBlockFilter(f, 'origin')).toEqual({ grade: 'a', q: 'white' });
    expect(withoutBlockFilter(f, 'grade')).toEqual({ origin: 'abroad', country: 'TR', q: 'white' });
  });

  it('offers only countries abroad with live lots', () => {
    expect(blockCountryOptions({ origins: [{ country: 'PK', count: 9 }, { country: 'tr', count: 2 }, { country: 'IT', count: 0 }] }).map((o) => [o.value, o.count])).toEqual([['TR', 2]]);
    expect(blockCountryOptions(null)).toEqual([]);
  });
});

describe('block texts', () => {
  it('uses the site slug, else the id', () => {
    expect(blockSlug(lot)).toBe(`afyon-white-marble-blocks-tr-${lot.id}`);
    expect(blockSlug({ id: lot.id, path: '/elsewhere/x' })).toBe(lot.id);
    expect(blockSlug({ id: lot.id })).toBe(lot.id);
  });

  it('formats price, origin and stock with the shared wording', () => {
    expect(blockPrice(lot)).toBe('USD 320 / tonne · FOB Izmir');
    expect(blockPrice({ ...lot, priceAmount: 45000, currency: 'PKR', terms: 'exw', port: null })).toBe('PKR 45,000 / tonne · EXW quarry');
    expect(blockPrice({ ...lot, priceAmount: null })).toBe('Price on request');
    expect(blockOrigin(lot)).toMatch(/Tur.* · Afyon$/);
    expect(blockStockLine(lot)).toBe('12 blocks available · 30-day lead time');
    expect(blockStockLine({ blocksAvailable: 1, leadTimeDays: null })).toBe('1 block available');
    expect(blockKind(lot)).toBe('Grade A · Marble');
    expect(blockCountText(1, true)).toBe('1 matching lot');
    expect(blockCountText(40, false)).toBe('Latest block lots');
  });

  it('never names the seller', () => {
    expect(blockSellerLabel(lot)).toMatch(/^Verified seller — Izmir, Tur/);
    expect(blockSellerLabel(lot)).not.toContain('Hidden Co');
    expect(blockSellerLabel({ seller: null, location: 'Quetta(Hazar Ganji)', originCountry: 'PK' })).toBe('Verified seller — Quetta');
    expect(JSON.stringify(blockSpecs(lot))).not.toContain('Hidden Co');
  });

  it('lists the specs in the site order', () => {
    const specs = Object.fromEntries(blockSpecs(lot));
    expect(specs['Typical dimensions']).toBe('280 × 160 × 150 cm');
    expect(specs['Price basis']).toBe('USD 320 per tonne');
    expect(specs['Min order']).toBe('2 blocks');
    expect(Object.fromEntries(blockSpecs({ ...lot, priceAmount: null }))['Price basis']).toBe('On request');
    expect(blockDealNote(lot)).toContain('landed PKR price');
    expect(blockDealNote({ direction: 'export' })).not.toContain('landed');
  });
});

describe('block quote request', () => {
  const contact = { name: ' Ali ', phone: '0300 1234567', city: ' Lahore ' };

  it('starts at the minimum order, landed price on for imported lots', () => {
    const form = emptyQuoteForm(lot, contact);
    expect(form.blocks).toBe(2);
    expect(form.landed).toBe(true);
    expect(form.destinationCity).toBe('Lahore');
    expect(emptyQuoteForm({ ...lot, direction: 'export', minOrderBlocks: 0 }, contact)).toMatchObject({ blocks: 1, landed: false });
  });

  it('keeps the stepper between the minimum order and the stock', () => {
    expect(stepBlocks(2, -1, lot)).toBe(2);
    expect(stepBlocks(2, 1, lot)).toBe(3);
    expect(stepBlocks(12, 1, lot)).toBe(12);
    expect(stepBlocks(NaN, 1, lot)).toBe(3);
  });

  it('validates contact, quantity and target', () => {
    const form = emptyQuoteForm(lot, contact);
    expect(blockQuoteProblems(form, lot)).toEqual({});
    expect(blockQuoteProblems({ ...form, contact: { name: '', phone: '' } }, lot)).toMatchObject({ name: expect.any(String), phone: expect.any(String) });
    expect(blockQuoteProblems({ ...form, blocks: 1 }, lot).quantity).toBe('Minimum order for this lot is 2 blocks');
    expect(blockQuoteProblems({ ...form, unit: 'tonnes', amount: '' }, lot).quantity).toBe('Enter the quantity in tonnes.');
    expect(blockQuoteProblems({ ...form, unit: 'tonnes', amount: '1' }, lot)).toEqual({}); // the minimum order is in blocks only
    expect(blockQuoteProblems({ ...form, target: 'abc' }, lot).target).toBeDefined();
    expect(blockQuoteProblems({ ...form, message: 'x'.repeat(1001) }, lot).message).toBeDefined();
  });

  it('builds the body the controller reads — never the honeypot', () => {
    const form = { ...emptyQuoteForm(lot, contact), unit: 'm3' as const, amount: '40', target: '280', company: ' Stone Works ', message: ' Need 2.8 m blocks ' };
    const body = blockQuoteBody(form, lot);
    expect(body).toEqual({
      name: 'Ali',
      phone: '03001234567',
      company: 'Stone Works',
      destinationCity: 'Lahore',
      quantity: 40,
      quantityUnit: 'm3',
      targetPriceUsd: 280,
      landedQuote: true,
      message: 'Need 2.8 m blocks',
    });
    expect(body).not.toHaveProperty('website');
    expect(body).not.toHaveProperty('city');
    const bare = blockQuoteBody({ ...emptyQuoteForm({ ...lot, direction: 'export' }, { name: 'Ali', phone: '03001234567' }), landed: true }, { ...lot, direction: 'export' });
    expect(bare).toEqual({ name: 'Ali', phone: '03001234567', quantity: 2, quantityUnit: 'blocks', landedQuote: false });
  });

  it('names the target price unit', () => {
    expect(targetPriceUnit('blocks')).toBe('tonne or block');
    expect(targetPriceUnit('tonnes')).toBe('tonne');
    expect(targetPriceUnit('m3')).toBe('m³');
  });
});

describe('own request', () => {
  it('describes the lot and the target', () => {
    expect(leadListingLine({ originCountry: 'TR', priceLabel: 'USD 320 / tonne · FOB Izmir' })).toMatch(/Tur.* · USD 320 \/ tonne · FOB Izmir$/);
    expect(leadListingLine({ originCountry: null, priceLabel: null })).toBe('');
    expect(leadTargetText(2800)).toBe('USD 2,800');
    expect(leadTargetText(null)).toBeNull();
  });
});
