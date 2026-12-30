import { categoryDisplay, cityFromSlug, cityGuess, citySlugOf, landingPriceRange, landingSiblings, landingSlug, parseLandingSlug, topStones } from './landing';

describe('landing slugs', () => {
  it('parses known categories only', () => {
    expect(parseLandingSlug('marble-in-lahore')).toEqual({ category: 'marble', citySlug: 'lahore' });
    expect(parseLandingSlug('sintered_stone-in-dera-ismail-khan')).toEqual({ category: 'sintered_stone', citySlug: 'dera-ismail-khan' });
    expect(parseLandingSlug('cheese-in-lahore')).toBeNull();
    expect(parseLandingSlug('marble')).toBeNull();
    expect(parseLandingSlug('marble-in-')).toBeNull();
    expect(parseLandingSlug('Marble-in-Lahore')).toBeNull();
    expect(parseLandingSlug(undefined)).toBeNull();
  });

  it('round-trips city ↔ slug', () => {
    const cities = ['Faisalabad', 'Nowshera Khairabad', 'Dera Ismail Khan', 'Rawalpindi'];
    for (const c of cities) expect(cityFromSlug(citySlugOf(c), cities)).toBe(c);
    expect(citySlugOf('Dera  Ismail Khan ')).toBe('dera-ismail-khan');
    expect(cityFromSlug('karachi', cities)).toBeNull();
    expect(landingSlug('marble', 'Nowshera Khairabad')).toBe('marble-in-nowshera-khairabad');
    expect(parseLandingSlug(landingSlug('granite', 'Dera Ismail Khan'))).toEqual({ category: 'granite', citySlug: 'dera-ismail-khan' });
    expect(cityGuess('dera-ismail-khan')).toBe('Dera Ismail Khan');
  });

  it('names categories like the site', () => {
    expect(categoryDisplay('marble')).toBe('Marble');
    expect(categoryDisplay('sintered_stone')).toBe('Sintered stone');
    expect(categoryDisplay('porcelain')).toBe('Porcelain tiles');
    expect(categoryDisplay('ceramic')).toBe('Ceramic tiles');
  });
});

describe('landing price range', () => {
  const l = (priceAmount: number | null, priceUnit = 'per_sqft', priceType = 'fixed', productType: string | null = 'slab') => ({ priceAmount, priceUnit, priceType, productType });

  it('needs two per-sq-ft prices', () => {
    expect(landingPriceRange([])).toBeNull();
    expect(landingPriceRange([l(650)])).toBeNull();
    expect(landingPriceRange([l(650), l(1200)])).toBe('Rs 650–1,200/sq ft');
    expect(landingPriceRange([l(650), l(650)])).toBe('Rs 650/sq ft');
  });

  it('ignores other units, on-request prices and non-slab products', () => {
    expect(landingPriceRange([l(650), l(90000, 'per_ton'), l(1200, 'per_sqft', 'on_request'), l(null), l(0)])).toBeNull();
    expect(landingPriceRange([l(650), l(700), l(40, 'per_sqft', 'fixed', 'paver'), l(9000, 'per_sqft', 'fixed', 'monument')])).toBe('Rs 650–700/sq ft');
    expect(landingPriceRange([l(650, 'per_sqft', 'negotiable'), l(800)])).toBe('Rs 650–800/sq ft');
  });
});

describe('landing cross-links', () => {
  const combos = [
    { category: 'marble', city: 'Islamabad' },
    { category: 'marble', city: 'Rawalpindi' },
    { category: 'granite', city: 'Islamabad' },
    { category: 'granite', city: 'Hattar' },
    { category: 'onyx', city: 'Islamabad' },
  ];

  it('offers siblings with stock only', () => {
    expect(landingSiblings(combos, 'marble', 'Islamabad')).toEqual({ otherCities: ['Rawalpindi'], otherCategories: ['granite', 'onyx'] });
    expect(landingSiblings(combos, 'granite', 'Hattar')).toEqual({ otherCities: ['Islamabad'], otherCategories: [] });
    expect(landingSiblings(combos, 'marble', 'Islamabad', 1).otherCategories).toEqual(['granite']);
  });

  it('ranks the stones on the page by how often they appear (hub name first)', () => {
    const rows = [{ stoneName: 'Ziarat White' }, { stoneName: 'ziarat white' }, { stoneName: 'Badal' }, { stoneName: 'Fancy Chips', hubName: 'Marble Chips' }, { stoneName: '' }];
    expect(topStones(rows)).toEqual([
      { name: 'Ziarat White', count: 2 },
      { name: 'Badal', count: 1 },
      { name: 'Marble Chips', count: 1 },
    ]);
    expect(topStones(rows, 1)).toHaveLength(1);
  });
});
