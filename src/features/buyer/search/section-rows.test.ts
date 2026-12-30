import { blockRow, machineryRow, slugOfPath, supplyRow } from './section-rows';
import type { BlockHit, MachineryHit, SupplyHit } from './types';

const ID = '6b07c9a32735c13fd02ccbd3';

describe('section search rows', () => {
  it('takes the public slug from the path', () => {
    expect(slugOfPath(`/machinery/breton-bridge-saw-lahore-${ID}`, ID)).toBe(`breton-bridge-saw-lahore-${ID}`);
    expect(slugOfPath(`/blocks/afyon-white-${ID}?x=1`, ID)).toBe(`afyon-white-${ID}`);
    expect(slugOfPath('', ID)).toBe(ID);
    expect(slugOfPath('/supplies', ID)).toBe(ID);
  });

  it('machinery: condition, year, make and the shared price text', () => {
    const hit: MachineryHit = { id: ID, title: 'Bridge saw', category: 'cutting', make: 'Breton', model: 'S400', year: 2019, condition: 'used', location: 'Lahore', priceAmount: 1200000, currency: 'PKR', coverUrl: null, path: `/machinery/bridge-saw-${ID}` };
    const row = machineryRow(hit, (slug) => `/machinery/${slug}`);
    expect(row.price).toBe('Rs 1,200,000');
    expect(row.facts).toBe('Used · 2019 · Cutting machines · Breton S400');
    expect(row.place).toBe('Lahore');
    expect(row.route).toBe(`/machinery/bridge-saw-${ID}`);
    expect(machineryRow({ ...hit, priceAmount: null, currency: 'USD' }, (s) => s).priceOnRequest).toBe(true);
    expect(machineryRow({ ...hit, currency: 'USD' }, (s) => s).price).toBe('US$ 1,200,000');
  });

  it('blocks: the country of origin is shown', () => {
    const hit: BlockHit = { id: ID, title: 'Afyon White block', stoneName: 'Afyon White', stoneType: 'marble', originCountry: 'TR', grade: 'a', location: null, blocksAvailable: 12, priceAmount: 320, priceBasis: 'per_tonne', terms: 'fob', port: 'Izmir', currency: 'USD', coverUrl: null, path: `/blocks/afyon-white-${ID}` };
    const row = blockRow(hit, (slug) => `/blocks/${slug}`);
    expect(row.place).toMatch(/Tur/);
    expect(row.price).toBe('USD 320 / tonne · FOB Izmir');
    expect(row.facts).toBe('Grade A · 12 blocks');
    expect(blockRow({ ...hit, originCountry: 'PK', location: 'Mardan', currency: 'PKR', terms: 'exw', port: null }, (s) => s).place).toBe('Mardan · Pakistan');
  });

  it('supplies: brand, model and made-in are shown; never a seller', () => {
    const hit: SupplyHit = { id: ID, title: 'Diamond blade 14"', category: 'blades_discs', brand: 'Bosch', model: 'X1', madeIn: 'DE', priceLabel: 'Rs 4,500 / piece', priceOnRequest: false, stockStatus: 'in_stock', city: 'Karachi', sellerCountry: 'PK', coverUrl: null, path: `/supplies/diamond-blade-${ID}` };
    const row = supplyRow(hit, (slug) => `/supplies/${slug}`);
    expect(row.facts).toMatch(/^Bosch X1 · Made in Germany · /);
    expect(row.price).toBe('Rs 4,500 / piece');
    expect(row.place).toBe('Karachi');
    expect(JSON.stringify(row)).not.toMatch(/seller/i);
    expect(supplyRow({ ...hit, brand: null, model: null, madeIn: null }, (s) => s).facts).toMatch(/^Saw blades & cutting discs/);
  });
});
