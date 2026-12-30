import { MACHINERY_CATEGORIES } from '@shared/machinery-schema';

import { machineryCategoryTiles, machineryCities, machineryCountText, machinerySlug } from './browse';
import { machinerySlugTarget } from './filters';

const ID = '6b07a1c2d3e4f5a6b7c8d9e0';

describe('machinerySlug', () => {
  it('uses the buyer site path', () => {
    expect(machinerySlug({ id: ID, path: `/machinery/bridge-saw-cutting-${ID}` })).toBe(`bridge-saw-cutting-${ID}`);
  });
  it('falls back to the id', () => {
    expect(machinerySlug({ id: ID })).toBe(ID);
    expect(machinerySlug({ id: ID, path: '/machinery/' })).toBe(ID);
    expect(machinerySlug({ id: ID, path: '/somewhere/else' })).toBe(ID);
    expect(machinerySlug({ id: ID, path: '/machinery/cutting' })).toBe(ID);
  });
  it('round-trips through the slug screen rule', () => {
    expect(machinerySlugTarget(machinerySlug({ id: ID, path: `/machinery/used-polisher-${ID}` }))).toEqual({ kind: 'detail', id: ID });
  });
});

describe('machineryCategoryTiles', () => {
  it('lists every category with its count', () => {
    const tiles = machineryCategoryTiles({ categories: [{ category: 'cutting', count: 4 }] });
    expect(tiles.map((t) => t.category)).toEqual([...MACHINERY_CATEGORIES]);
    expect(tiles.find((t) => t.category === 'cutting')?.count).toBe(4);
    expect(tiles.find((t) => t.category === 'polishing')?.count).toBe(0);
    expect(tiles.every((t) => t.label && t.subhead)).toBe(true);
  });
  it('survives a missing sitemap', () => {
    expect(machineryCategoryTiles(null)).toHaveLength(MACHINERY_CATEGORIES.length);
  });
});

describe('machineryCities', () => {
  it('keeps the cities of one category that have stock', () => {
    const combos = [
      { category: 'cutting', city: 'Lahore', count: 2 },
      { category: 'cutting', city: 'Karachi', count: 0 },
      { category: 'polishing', city: 'Multan', count: 1 },
      { category: 'cutting', city: ' ', count: 1 },
    ];
    expect(machineryCities({ combos }, 'cutting')).toEqual(['Lahore']);
    expect(machineryCities(undefined, 'cutting')).toEqual([]);
  });
});

describe('machineryCountText', () => {
  it('follows the site wording', () => {
    expect(machineryCountText(12, false, false)).toBe('Latest machines');
    expect(machineryCountText(1, true, false)).toBe('1 matching machine');
    expect(machineryCountText(3, true, true)).toBe('3 matching machines');
    expect(machineryCountText(1, false, true)).toBe('1 machine');
    expect(machineryCountText(1200, false, true)).toBe('1,200 machines');
  });
});
