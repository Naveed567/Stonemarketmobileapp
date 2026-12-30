import { suggestGroups } from './suggest-rows';

const data = {
  items: [
    { kind: 'category' as const, label: 'Marble', sub: '120 listings · 30 in Lahore' },
    { kind: 'stone' as const, label: 'Ziarat White', sub: '21 listings' },
    { kind: 'brand' as const, label: 'Marmo', sub: null },
    { kind: 'stone' as const, label: 'ziarat white', sub: 'duplicate' },
  ],
  trending: ['Black Galaxy', 'ziarat white', ''],
  popular: [{ kind: 'stone' as const, label: 'Black Galaxy', sub: '9 listings · 4 in Lahore' }],
};

describe('suggestGroups', () => {
  it('typed: API matches first (with the kind in the stock line), then matching recents', () => {
    const groups = suggestGroups({ typed: 'zi', city: 'Lahore', recents: ['Ziarat grey', 'onyx'], data, suggest: true });
    expect(groups.map((g) => g.key)).toEqual(['matches', 'recent']);
    expect(groups[0]!.rows).toEqual([
      { kind: 'category', label: 'Marble', sub: 'Material · 120 listings · 30 in Lahore' },
      { kind: 'stone', label: 'Ziarat White', sub: '21 listings' },
      { kind: 'brand', label: 'Marmo', sub: 'Brand' },
    ]);
    expect(groups[1]!.rows).toEqual([{ kind: 'recent', label: 'Ziarat grey', sub: '' }]);
  });

  it('typed: a match that is already a recent search, or equals the typed text, is not repeated', () => {
    const groups = suggestGroups({ typed: 'marble', city: '', recents: ['Ziarat White marble'], data: { items: [{ kind: 'stone', label: 'Ziarat White Marble' }, { kind: 'category', label: 'Marble' }] }, suggest: true });
    expect(groups.map((g) => g.key)).toEqual(['recent']);
  });

  it('empty box: recents, trending without the recents, popular with the city in its title', () => {
    const groups = suggestGroups({ typed: ' ', city: 'Lahore', recents: ['Ziarat White'], data, suggest: true });
    expect(groups.map((g) => [g.key, g.title, g.rows.map((r) => r.label)])).toEqual([
      ['recent', 'Recent searches', ['Ziarat White']],
      ['trending', 'Trending', ['Black Galaxy']],
      ['popular', 'Popular near Lahore', ['Black Galaxy']],
    ]);
    expect(suggestGroups({ typed: '', city: '', recents: [], data, suggest: true }).at(-1)!.title).toBe('Popular stones');
  });

  it('section scopes get recents only', () => {
    expect(suggestGroups({ typed: 'zi', city: '', recents: ['Ziarat grey'], data, suggest: false }).map((g) => g.key)).toEqual(['recent']);
    expect(suggestGroups({ typed: '', city: '', recents: [], data, suggest: false })).toEqual([]);
  });

  it('survives a missing or odd response', () => {
    expect(suggestGroups({ typed: 'zi', city: '', recents: [], data: undefined, suggest: true })).toEqual([]);
    expect(suggestGroups({ typed: '', city: '', recents: [], data: { items: null, trending: null, popular: null }, suggest: true })).toEqual([]);
  });
});
