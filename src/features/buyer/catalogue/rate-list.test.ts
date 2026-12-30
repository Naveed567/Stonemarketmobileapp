import { categoryCap, categoryKeyOf, marbleVsGranite, materialExtras, perSqft, rateContents, rateFaq, shownChanges } from './rate-list';
import type { RateList, RateListSections } from './types';

const t = (min: number, max: number) => ({ min, max, rawMin: min, rawMax: max, count: 6 });
const sections = (over: Partial<RateListSections> = {}): RateListSections => ({
  listings: 446,
  cities: ['Islamabad', 'Rawalpindi'],
  marble: { local: t(76, 875), imported: t(950, 3100), colours: [], importedStones: [], cities: [], white: t(95, 780), cheapest: { slug: 'sunny-grey-marble', name: 'Sunny Grey Marble', rate: 1085 } },
  granite: { all: t(165, 3650), local: { range: t(165, 2200), count: 83 }, imported: { range: null, count: 0 }, colours: [], cities: [], black: t(340, 2150) },
  popularMarble: [],
  popularGranite: [],
  changes: null,
  ...over,
});
const stone = (slug: string, colour: string | null, count: number) => ({ slug, name: slug.replace(/-/g, ' '), colour, count, range: null, cities: [] });

describe('rate list FAQ', () => {
  it('answers the 8 site questions with live numbers', () => {
    const faq = rateFaq({ sections: sections() }, '15 December 2026');
    expect(faq).toHaveLength(8);
    expect(faq[0]!.q).toBe('What is the marble price in Pakistan today?');
    expect(faq[0]!.a).toContain('local marble costs about Rs 76–875 per sq ft and imported marble about Rs 950–3,100 per sq ft');
    expect(faq[1]!.a).toContain('Granite costs about Rs 165–3,650 per sq ft this month');
    expect(faq[2]!.a).toContain('Sunny Grey Marble at Rs 1,085 per sq ft');
    expect(faq[3]!.a).toContain('Rs 95–780 per sq ft');
    expect(faq[4]!.a).toContain('Rs 340–2,150 per sq ft');
    expect(faq[7]!.a).toContain('last updated on 15 December 2026');
    for (const f of faq) expect(f.a).not.toMatch(/dealer/i);
  });

  it('falls back to number-free answers without data', () => {
    const faq = rateFaq(null, null);
    expect(faq).toHaveLength(8);
    expect(faq[0]!.a.startsWith('Local marble is priced per square foot,')).toBe(true);
    expect(faq[3]!.a).toContain('a range of rates per sq ft');
    expect(faq[7]!.a).not.toContain('last updated');
    for (const f of faq) expect(f.a).not.toMatch(/undefined|null/);
  });
});

describe('rate list shaping', () => {
  it('hides the changes block until something changed', () => {
    expect(shownChanges(null)).toBeNull();
    expect(shownChanges({ since: '2026-11', up: [], down: [], added: [] })).toBeNull();
    expect(shownChanges({ since: '2026-11', up: [], down: [], added: [{ slug: 'mosaic', name: 'Mosaic' }] })?.since).toBe('2026-11');
  });

  it('lists jump chips for the sections that exist', () => {
    expect(rateContents(null).map((c) => c.id)).toEqual(['marble-vs-granite', 'price-factors', 'cost', 'faq']);
    const full = { sections: sections({ changes: { since: '2026-11', up: [{ slug: 'a', name: 'A', from: 100, to: 120, pct: 20 }], down: [], added: [] } }), categories: [{ category: 'marble', stones: [stone('a', 'white', 1)] }] };
    expect(rateContents(full).map((c) => c.id)).toEqual(['marble-price', 'granite-price', 'marble-vs-granite', 'price-factors', 'cost', 'changes', 'all-stones', 'faq']);
  });

  it('puts live rates in the comparison', () => {
    expect(marbleVsGranite({ sections: sections() })[0]).toEqual(['Typical rate', 'Rs 76–875 per sq ft (local)', 'Rs 165–3,650 per sq ft']);
    expect(marbleVsGranite(null)[0]).toEqual(['Typical rate', 'Per sq ft, see above', 'Per sq ft, see above']);
    expect(marbleVsGranite(null)).toHaveLength(5);
  });

  it('formats small things', () => {
    expect(perSqft(null)).toBeNull();
    expect(perSqft({ min: 90, max: 90 })).toBe('Rs 90 per sq ft');
    expect(categoryCap('sintered_stone')).toBe('Sintered stone');
    expect(categoryKeyOf('sintered-stone')).toBe('sintered_stone');
    expect(categoryKeyOf('Marble')).toBe('marble');
  });
});

describe('material extras', () => {
  const data: Pick<RateList, 'categories'> = {
    categories: [
      { category: 'marble', stones: [stone('ziarat-white', 'white', 21), stone('sunny-white', 'white', 7), stone('badal', 'grey', 9), stone('mystery', null, 30), stone('gone', 'black', 0)] },
      { category: 'granite', stones: [stone('black-galaxy', 'black', 4)] },
    ],
  };

  it('offers colours with stock, in palette order, and the most listed stones', () => {
    const x = materialExtras(data, 'marble', 3);
    expect(x.colours).toEqual([
      { colour: 'white', label: 'White', stones: 2 },
      { colour: 'grey', label: 'Grey', stones: 1 },
    ]);
    expect(x.popular.map((s) => s.slug)).toEqual(['mystery', 'ziarat-white', 'badal']);
  });

  it('is empty for a material without rows', () => {
    expect(materialExtras(data, 'quartz')).toEqual({ colours: [], popular: [] });
    expect(materialExtras(null, 'marble')).toEqual({ colours: [], popular: [] });
  });
});
