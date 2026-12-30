import { MACHINERY_CATEGORIES, MACHINERY_TYPES } from '@shared/machinery-schema';

import {
  hasMachineryFilters,
  machineryFeedQuery,
  machineryFilterChips,
  machineryFilterCount,
  machineryFilterParams,
  machinerySlugTarget,
  machineryTypeOptions,
  parseMachineryFilters,
  withoutMachineryFilter,
} from './filters';

const ID = '6b07c9a32735c13fd02ccbd3';

describe('machinery filters', () => {
  it('parses the site URL and drops unknown values', () => {
    expect(parseMachineryFilters({ type: 'bridge_saw', condition: 'used', origin: 'pk', minPrice: '100000', maxPrice: '900000', currency: 'USD', q: ' saw ' })).toEqual({
      q: 'saw',
      type: 'bridge_saw',
      condition: 'used',
      origin: 'pk',
      minPrice: 100000,
      maxPrice: 900000,
      currency: 'USD',
    });
    expect(parseMachineryFilters({ type: 'rocket', condition: 'broken', origin: 'mars', minPrice: '-4', maxPrice: 'x', currency: 'EUR' })).toEqual({});
    // a currency without a range means nothing
    expect(parseMachineryFilters({ currency: 'USD' })).toEqual({});
    expect(parseMachineryFilters({ condition: ['new', 'used'] })).toEqual({ condition: 'new' });
  });

  it('round-trips through link params', () => {
    const f = parseMachineryFilters({ type: 'bridge_saw', condition: 'new', origin: 'international', maxPrice: '5000', currency: 'USD', q: 'cnc' });
    expect(parseMachineryFilters(machineryFilterParams(f))).toEqual(f);
    expect(machineryFilterParams({})).toEqual({});
    expect(machineryFilterParams({ currency: 'USD' })).toEqual({});
  });

  it('builds the API query with the page scope', () => {
    expect(machineryFeedQuery({}, {})).toEqual({});
    expect(machineryFeedQuery({ condition: 'used', q: ' saw ' }, { category: 'cutting', city: 'Lahore' })).toEqual({ category: 'cutting', city: 'Lahore', q: 'saw', condition: 'used' });
    // a price range defaults to PKR
    expect(machineryFeedQuery({ minPrice: 5 })).toEqual({ minPrice: 5, currency: 'PKR' });
    expect(machineryFeedQuery({ maxPrice: 9, currency: 'USD' })).toEqual({ maxPrice: 9, currency: 'USD' });
    // a type of another category is dropped on a category page
    expect(machineryFeedQuery({ type: 'bridge_saw' }, { category: 'polishing' })).toEqual({ category: 'polishing' });
    expect(machineryFeedQuery({ type: 'bridge_saw' }, { category: 'cutting' })).toEqual({ category: 'cutting', type: 'bridge_saw' });
  });

  it('counts and labels the active filters', () => {
    expect(machineryFilterCount({})).toBe(0);
    expect(hasMachineryFilters({ q: '  ' })).toBe(false);
    expect(machineryFilterCount({ q: 'x', type: 'bridge_saw', condition: 'new', origin: 'pk', minPrice: 1, maxPrice: 2, currency: 'USD' })).toBe(5);
    expect(machineryFilterChips({ type: 'bridge_saw', origin: 'international', minPrice: 1000, maxPrice: 25000, currency: 'USD' }).map((c) => c.label)).toEqual(['Bridge saw', 'International', 'USD 1,000 – 25,000']);
    expect(machineryFilterChips({ minPrice: 500000 })[0]?.label).toBe('From PKR 500,000');
    expect(machineryFilterChips({ maxPrice: 500000 })[0]?.label).toBe('Up to PKR 500,000');
    expect(withoutMachineryFilter({ type: 'bridge_saw', minPrice: 1, currency: 'USD' }, 'price')).toEqual({ type: 'bridge_saw' });
    expect(withoutMachineryFilter({ type: 'bridge_saw', origin: 'pk' }, 'type')).toEqual({ origin: 'pk' });
  });

  it('offers no legacy consumable types unless one is selected', () => {
    const legacy = MACHINERY_CATEGORIES.flatMap((c) => MACHINERY_TYPES[c]).filter((t) => t.legacy);
    expect(machineryTypeOptions(null).some((t) => t.legacy)).toBe(false);
    if (legacy[0]) expect(machineryTypeOptions(null, legacy[0].slug).map((t) => t.slug)).toContain(legacy[0].slug);
    expect(machineryTypeOptions('cutting').every((t) => MACHINERY_TYPES.cutting.includes(t))).toBe(true);
  });
});

describe('/machinery/[slug]', () => {
  it('is a category page for every category key', () => {
    for (const c of MACHINERY_CATEGORIES) expect(machinerySlugTarget(c)).toEqual({ kind: 'category', category: c });
  });

  it('is a machine when the slug ends in an id', () => {
    expect(machinerySlugTarget(`used-bridge-saw-cutting-${ID}`)).toEqual({ kind: 'detail', id: ID });
    expect(machinerySlugTarget(ID)).toEqual({ kind: 'detail', id: ID });
    expect(machinerySlugTarget([`a-${ID}`])).toEqual({ kind: 'detail', id: ID });
  });

  it('is nothing otherwise', () => {
    expect(machinerySlugTarget('bridge-saws')).toBeNull();
    expect(machinerySlugTarget('')).toBeNull();
    expect(machinerySlugTarget(undefined)).toBeNull();
  });
});
