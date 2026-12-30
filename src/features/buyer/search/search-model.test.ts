import {
  activeChips,
  adoptLinkCity,
  applyFilterDraft,
  clearFilters,
  effectiveCity,
  fallbackQuery,
  followMemory,
  formOptions,
  formOrType,
  hasFilters,
  headingFor,
  memoryAfterLink,
  paramsFromQuery,
  parseSearchParams,
  pickCity,
  removeChip,
  scopesFor,
  searchParamsPatch,
  searchRouteParams,
  serializeSearch,
  showLabel,
  showMoreElsewhere,
  stoneQuery,
  validFilter,
  verticalQuery,
  wantsFallback,
  withFilter,
  withKeyword,
  withFormOrType,
  type Scope,
  type SearchState,
} from './search-model';

const ALL: readonly Scope[] = ['stone', 'machinery', 'blocks'];
const parse = (query: string, scopes: readonly Scope[] = ALL) => parseSearchParams(paramsFromQuery(query), scopes);

describe('search model — link ↔ state', () => {
  it('reads keyword, city, category and the default scope', () => {
    const s = parse('q=ziarat%20white&city=Rawalpindi&category=marble');
    expect(s).toEqual({ q: 'ziarat white', scope: 'stone', city: 'Rawalpindi', category: 'marble' });
  });

  it('city: absent → inherit, all / empty → explicit everywhere', () => {
    expect(parse('').city).toBeUndefined();
    expect(parse('city=all').city).toBe('all');
    expect(parse('city=').city).toBe('all');
    expect(parse('q=x+y').q).toBe('x y');
  });

  it('scope: blocks alias, unknown or switched-off scope → stone', () => {
    expect(parse('scope=import').scope).toBe('blocks');
    expect(parse('scope=machinery', ['stone']).scope).toBe('stone');
    expect(parse('scope=supplies').scope).toBe('stone');
    expect(parse('q=blade&scope=supplies', ['stone', 'supplies']).scope).toBe('supplies');
  });

  it('strict and sort', () => {
    expect(parse('strict=1').strict).toBe(true);
    expect(parse('strict=0').strict).toBeUndefined();
    expect(parse('sort=price_asc').sort).toBe('price_asc');
    expect(parse('sort=relevance').sort).toBeUndefined();
    expect(parse('sort=bogus').sort).toBeUndefined();
  });

  it('drops unknown filter values', () => {
    const s = parse('category=cheese&form=cube&finish=shiny&priceUnit=per_mile&type=nothing&colour=ultraviolet&application=moon&minPrice=abc&maxPrice=-5&node=Bad%20Slug');
    expect(s).toEqual({ q: '', scope: 'stone' });
    expect(validFilter('minPrice', '0100')).toBe('100');
    expect(validFilter('category', 'granite')).toBe('granite');
  });

  it('accepts route params given as arrays', () => {
    expect(parseSearchParams({ q: ['onyx', 'x'], city: ['Lahore'] }, ALL)).toEqual({ q: 'onyx', scope: 'stone', city: 'Lahore' });
  });

  it('writes the web key order and omits defaults', () => {
    const st: SearchState = { q: 'x', scope: 'stone', city: 'Taxila', minPrice: '100', strict: true };
    expect(serializeSearch(st)).toBe('q=x&city=Taxila&minPrice=100&strict=1');
    expect(serializeSearch(parse(serializeSearch(st)))).toBe(serializeSearch(st));
    expect(serializeSearch({ q: '', scope: 'stone' })).toBe('');
    expect(serializeSearch({ q: '', scope: 'stone', city: 'all' })).toBe('city=all');
    expect(serializeSearch({ q: 'x', scope: 'machinery' })).toBe('q=x&scope=machinery');
    expect(serializeSearch({ q: 'x', scope: 'stone', sort: 'newest' })).toBe('q=x&sort=newest');
    expect(serializeSearch({ q: 'x', scope: 'stone', sort: 'relevance' })).toBe('q=x');
    expect(serializeSearch({ q: 'blade', scope: 'supplies', city: 'Lahore' })).toBe('q=blade&city=Lahore&scope=supplies');
    expect(serializeSearch({ q: 'ziarat white', scope: 'stone' })).toBe('q=ziarat+white');
  });

  it('type + colour serialise after the older keys', () => {
    const st = parse('q=chips&type=chips&colour=white&form=slab', ['stone']);
    expect(st.type).toBe('chips');
    expect(st.colour).toBe('white');
    expect(serializeSearch(st)).toBe('q=chips&form=slab&type=chips&colour=white');
    expect(serializeSearch({ q: 'x', scope: 'stone', form: 'slab', priceUnit: 'per_sqft' })).toBe('q=x&form=slab&priceUnit=per_sqft');
  });

  it('round-trips a full state', () => {
    const full: SearchState = {
      q: 'black galaxy',
      scope: 'stone',
      city: 'Islamabad (I9)',
      category: 'granite',
      application: 'flooring',
      form: 'slab',
      finish: 'polished',
      minPrice: '100',
      maxPrice: '900',
      priceUnit: 'per_sqft',
      colour: 'black',
      node: 'granite',
      strict: true,
      sort: 'price_desc',
    };
    expect(parse(serializeSearch(full))).toEqual(full);
    expect(Object.fromEntries(searchRouteParams(full)).city).toBe('Islamabad (I9)');
  });
});

describe('search model — city memory', () => {
  it('a link without a city inherits the memory; city=all does not', () => {
    expect(effectiveCity({}, 'Lahore')).toBe('Lahore');
    expect(effectiveCity({}, null)).toBe('');
    expect(effectiveCity({ city: 'all' }, 'Lahore')).toBe('');
    expect(effectiveCity({ city: 'Taxila' }, 'Lahore')).toBe('Taxila');
  });

  it('a named city in a link is remembered; all / none keep the memory', () => {
    expect(memoryAfterLink({ city: 'Taxila' }, 'Lahore')).toBe('Taxila');
    expect(memoryAfterLink({ city: 'all' }, 'Lahore')).toBe('Lahore');
    expect(memoryAfterLink({}, null)).toBeNull();
  });

  it('picking a city writes the memory and clears "<city> only"', () => {
    const picked = pickCity({ q: 'x', scope: 'stone', city: 'all', strict: true }, 'Peshawar');
    expect(picked).toEqual({ state: { q: 'x', scope: 'stone' }, memory: 'Peshawar' });
    expect(pickCity({ q: '', scope: 'stone', city: 'Lahore' }, null).memory).toBeNull();
  });

  it('follows the memory when it changes elsewhere', () => {
    const inherit: SearchState = { q: 'x', scope: 'stone' };
    expect(followMemory(inherit, 'Lahore')).toBe(inherit);
    const linked: SearchState = { q: 'x', scope: 'stone', city: 'Taxila' };
    expect(followMemory(linked, 'Taxila')).toBe(linked);
    expect(followMemory({ q: 'x', scope: 'stone', city: 'all', strict: true }, 'Lahore')).toEqual({ q: 'x', scope: 'stone' });
    expect(followMemory(linked, null)).toEqual({ q: 'x', scope: 'stone' });
  });

  it('removing the city chip clears the memory', () => {
    expect(removeChip({ q: 'x', scope: 'stone', city: 'Taxila', category: 'marble' }, 'city')).toEqual({ state: { q: 'x', scope: 'stone', category: 'marble' }, clearMemory: true });
    expect(removeChip({ q: 'x', scope: 'stone', minPrice: '1', maxPrice: '2', priceUnit: 'per_sqft' }, 'price')).toEqual({ state: { q: 'x', scope: 'stone' }, clearMemory: false });
    expect(removeChip({ q: '', scope: 'stone', node: 'marble' }, 'node').state).toEqual({ q: '', scope: 'stone' });
  });
});

describe('search model — API queries', () => {
  it('builds the stone query (memory city, filters, sort)', () => {
    expect(stoneQuery({ q: 'onyx', scope: 'stone', category: 'onyx', sort: 'newest' }, 'Lahore')).toEqual({ q: 'onyx', city: 'Lahore', category: 'onyx', sort: 'newest' });
    expect(stoneQuery({ q: '', scope: 'stone', city: 'all' }, 'Lahore')).toEqual({});
    expect(stoneQuery({ q: '', scope: 'stone', node: 'marble', minPrice: '50' }, null)).toEqual({ node: 'marble', minPrice: '50' });
  });

  it('the fallback is the same search without the city', () => {
    expect(fallbackQuery({ q: 'onyx', city: 'Lahore', category: 'onyx' })).toEqual({ q: 'onyx', category: 'onyx', fallback: true });
  });

  it('decides the fallback', () => {
    const base = { scope: 'stone' as Scope, city: 'Lahore', strict: false, loaded: true, total: 0 };
    expect(wantsFallback(base)).toBe(true);
    expect(wantsFallback({ ...base, strict: true })).toBe(false);
    expect(wantsFallback({ ...base, city: '' })).toBe(false);
    expect(wantsFallback({ ...base, total: 3 })).toBe(false);
    expect(wantsFallback({ ...base, loaded: false })).toBe(false);
    expect(wantsFallback({ ...base, scope: 'machinery' })).toBe(false);
  });

  it('offers "more in other cities" for 1–2 results in a city', () => {
    expect(showMoreElsewhere({ city: 'Lahore', total: 2, hasMore: false })).toBe(true);
    expect(showMoreElsewhere({ city: 'Lahore', total: 3, hasMore: false })).toBe(false);
    expect(showMoreElsewhere({ city: '', total: 1, hasMore: false })).toBe(false);
    expect(showMoreElsewhere({ city: 'Lahore', total: 0, hasMore: false })).toBe(false);
  });

  it('section scopes: blocks have no city', () => {
    expect(verticalQuery('machinery', { q: 'saw' }, 'Lahore')).toEqual({ q: 'saw', city: 'Lahore' });
    expect(verticalQuery('blocks', { q: 'afyon' }, 'Lahore')).toEqual({ q: 'afyon', city: undefined });
    expect(verticalQuery('supplies', { q: '' }, '')).toEqual({ q: undefined, city: undefined });
  });
});

describe('search model — filters, chips, heading', () => {
  it('form vs newer product type', () => {
    const base: SearchState = { q: '', scope: 'stone', finish: 'polished' };
    expect(withFormOrType(base, 'slab')).toEqual({ q: '', scope: 'stone', finish: 'polished', form: 'slab' });
    expect(withFormOrType({ ...base, form: 'slab' }, 'chips')).toEqual({ q: '', scope: 'stone', type: 'chips' });
    expect(withFormOrType({ ...base, type: 'chips' }, '')).toEqual(base);
    expect(formOrType({ form: 'slab', type: 'chips' })).toBe('chips');
    expect(formOptions(['slab', 'chips', 'bogus'], 'stairs').map((o) => o.value)).toEqual(['slab', 'tile', 'block', 'finished_piece', 'chips', 'stairs']);
    expect(formOptions(null).length).toBe(4);
  });

  it('sets, clears and resets filters', () => {
    const s = withFilter({ q: 'x', scope: 'stone', strict: true }, 'colour', 'white');
    expect(s).toEqual({ q: 'x', scope: 'stone', colour: 'white' });
    expect(withFilter(s, 'colour', '')).toEqual({ q: 'x', scope: 'stone' });
    expect(withFilter(s, 'colour', 'nope')).toEqual({ q: 'x', scope: 'stone' });
    expect(hasFilters(s)).toBe(true);
    expect(clearFilters({ ...s, city: 'Lahore', sort: 'newest', node: 'marble' })).toEqual({ q: 'x', scope: 'stone', city: 'Lahore', sort: 'newest' });
    expect(hasFilters({ q: 'x', scope: 'stone', city: 'Lahore', sort: 'newest' })).toBe(false);
  });

  it('chips: city + each filter, price merged', () => {
    const chips = activeChips({ q: 'x', scope: 'stone', category: 'marble', application: 'flooring', minPrice: '100', maxPrice: '500', priceUnit: 'per_sqft' }, { city: 'Rawalpindi', withCity: true });
    expect(chips.map((c) => c.key)).toEqual(['city', 'category', 'application', 'price']);
    expect(chips[0]!.label).toBe('Rawalpindi');
    expect(chips[3]!.label).toMatch(/^Rs 100–500 /);
    expect(activeChips({ q: 'x', scope: 'stone', city: 'all' }, { city: '', withCity: true })).toEqual([]);
    expect(activeChips({ q: 'x', scope: 'blocks' }, { city: 'Rawalpindi', withCity: false })).toEqual([]);
    expect(activeChips({ q: 'x', scope: 'stone', sort: 'newest' }, { city: '', withCity: true })).toEqual([]);
    expect(activeChips({ q: '', scope: 'stone', type: 'chips', colour: 'white' }, { city: '', withCity: true }).map((c) => `${c.key}:${c.label}`)).toEqual(['type:Chips', 'colour:White']);
    expect(activeChips({ q: '', scope: 'stone', maxPrice: '900' }, { city: '', withCity: true })[0]!.label).toBe('Up to Rs 900');
    expect(activeChips({ q: '', scope: 'stone', node: 'kitchen-tops' }, { city: '', withCity: true, nodeLabel: 'Kitchen tops' })[0]).toEqual({ key: 'node', label: 'Kitchen tops' });
  });

  it('heading and the sheet button', () => {
    expect(headingFor({ scope: 'stone', q: 'ziarat white', city: 'Rawalpindi', total: 12 })).toBe('12 listings for “ziarat white” in Rawalpindi');
    expect(headingFor({ scope: 'stone', q: '', city: 'Rawalpindi', total: 1 })).toBe('1 listing in Rawalpindi');
    expect(headingFor({ scope: 'stone', q: '', city: '', total: 1240 })).toBe('1,240 listings');
    expect(headingFor({ scope: 'machinery', q: 'saw', city: '', total: 2 })).toBe('2 machines for “saw”');
    expect(headingFor({ scope: 'supplies', q: 'blade', city: '', total: 2 })).toBe('2 items for “blade”');
    expect(headingFor({ scope: 'blocks', q: '', city: '', total: 1 })).toBe('1 lot');
    expect(showLabel(1, false)).toBe('Show 1 listing');
    expect(showLabel(1500, false)).toBe('Show 1,500 listings');
    expect(showLabel(3, true)).toBe('Updating…');
    expect(showLabel(undefined, false)).toBe('Updating…');
  });
});

describe('screen glue', () => {
  it('offers stone always and a section only while it is visible', () => {
    expect(scopesFor({})).toEqual(['stone']);
    expect(scopesFor({ stone: false, machinery: true, blocks: false, supplies: true })).toEqual(['stone', 'machinery', 'supplies']);
  });

  it('writes every owned key, so a removed filter leaves the route', () => {
    const patch = searchParamsPatch({ q: 'ziarat white', scope: 'machinery', city: 'all', colour: 'white', sort: 'newest', strict: true });
    expect(patch).toMatchObject({ q: 'ziarat white', city: 'all', colour: 'white', sort: 'newest', scope: 'machinery', strict: '1' });
    expect(Object.keys(patch).sort()).toEqual(['application', 'category', 'city', 'colour', 'finish', 'form', 'maxPrice', 'minPrice', 'node', 'priceUnit', 'q', 'scope', 'sort', 'strict', 'type']);
    const empty = searchParamsPatch({ q: '', scope: 'stone', sort: 'relevance' });
    expect(Object.values(empty).every((v) => v === undefined)).toBe(true);
    expect('colour' in empty).toBe(true);
  });

  it('round-trips through the route parameters', () => {
    const state: SearchState = { q: 'onyx', scope: 'blocks', city: 'Lahore', form: 'slab', minPrice: '100', node: 'marble', sort: 'price_asc', strict: true };
    expect(parseSearchParams(searchParamsPatch(state), ALL)).toEqual(state);
  });

  it('a link that names a city hands it to the memory and inherits from then on', () => {
    expect(adoptLinkCity({ q: 'x', scope: 'stone', city: 'Lahore', strict: true })).toEqual({ state: { q: 'x', scope: 'stone', strict: true }, memory: 'Lahore' });
    expect(adoptLinkCity({ q: 'x', scope: 'stone', city: 'all' })).toBeNull();
    expect(adoptLinkCity({ q: 'x', scope: 'stone' })).toBeNull();
  });

  it('filter sheet: an untouched city keeps the link mode and the memory', () => {
    const applied: SearchState = { q: 'x', scope: 'stone', city: 'all' };
    expect(applyFilterDraft(applied, { ...applied, colour: 'white' }, '', null)).toEqual({ state: { q: 'x', scope: 'stone', city: 'all', colour: 'white' }, memory: undefined });
    // "Clear all" in the sheet drops the city from the draft; the search still ran everywhere and stays there.
    expect(applyFilterDraft(applied, { q: 'x', scope: 'stone' }, '', null).state.city).toBe('all');
    expect(applyFilterDraft({ q: '', scope: 'stone' }, { q: '', scope: 'stone', finish: 'honed' }, 'Lahore', 'Lahore')).toEqual({ state: { q: '', scope: 'stone', finish: 'honed' }, memory: undefined });
  });

  it('filter sheet: a changed city becomes the remembered one', () => {
    expect(applyFilterDraft({ q: '', scope: 'stone', city: 'all', strict: true }, { q: '', scope: 'stone', city: 'all', strict: true, colour: 'black' }, '', 'Karachi')).toEqual({
      state: { q: '', scope: 'stone', colour: 'black' },
      memory: 'Karachi',
    });
    expect(applyFilterDraft({ q: '', scope: 'stone' }, { q: '', scope: 'stone' }, 'Lahore', null)).toEqual({ state: { q: '', scope: 'stone' }, memory: null });
  });

  it('a new keyword is tidied and leaves "<city> only"', () => {
    expect(withKeyword({ q: 'a', scope: 'stone', strict: true, colour: 'white' }, '  ziarat   white ')).toEqual({ q: 'ziarat white', scope: 'stone', colour: 'white' });
    expect(withKeyword({ q: 'a', scope: 'stone' }, 'onyx', true)).toEqual({ q: 'onyx', scope: 'stone', city: 'all' });
    expect(withKeyword({ q: 'a', scope: 'stone' }, 'x'.repeat(200)).q).toHaveLength(120);
  });
});
