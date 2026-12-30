import { cityFromSlug, cityNameGuess, citySlug, idFromSlug, oneParam, paramsKey, plural, positiveInt } from './slug';

const ID = '6b07c9a32735c13fd02ccbd3';

describe('section slugs', () => {
  it('reads the id tail of a detail slug', () => {
    expect(idFromSlug(`bridge-saw-cutting-${ID}`)).toBe(ID);
    expect(idFromSlug(ID)).toBe(ID);
    expect(idFromSlug([`x-${ID}`])).toBe(ID);
    expect(idFromSlug('cutting')).toBeNull();
    expect(idFromSlug(`${ID}-more`)).toBeNull();
    expect(idFromSlug(undefined)).toBeNull();
  });

  it('matches a city slug only against cities with stock', () => {
    expect(citySlug('Dera Ghazi Khan')).toBe('dera-ghazi-khan');
    expect(cityFromSlug('lahore', ['Karachi', 'Lahore'])).toBe('Lahore');
    expect(cityFromSlug('LAHORE', ['Lahore'])).toBe('Lahore');
    expect(cityFromSlug('quetta', ['Lahore'])).toBeNull();
    expect(cityNameGuess('dera-ghazi-khan')).toBe('Dera Ghazi Khan');
  });

  it('reads route params', () => {
    expect(oneParam({ a: [' x ', 'y'] }, 'a')).toBe('x');
    expect(oneParam({}, 'a')).toBe('');
    expect(paramsKey({ a: '1', b: ['2'], c: 'ignored' }, ['a', 'b'])).toBe('a=1&b=2');
  });

  it('counts and parses numbers', () => {
    expect(plural(1, 'machine')).toBe('1 machine');
    expect(plural(1200, 'lot')).toBe('1,200 lots');
    expect(plural(2, 'box', 'boxes')).toBe('2 boxes');
    expect(positiveInt('12')).toBe(12);
    expect(positiveInt('1,200')).toBe(1200);
    expect(positiveInt('0')).toBeNull();
    expect(positiveInt('abc')).toBeNull();
    expect(positiveInt('')).toBeNull();
    expect(positiveInt(5_000_000)).toBeNull();
  });
});
