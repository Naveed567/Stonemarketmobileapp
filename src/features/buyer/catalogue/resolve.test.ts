import { cleanCitySlug, cleanStoneSlug, hubResolution } from './resolve';

describe('stone slug resolution', () => {
  it('cleans route params', () => {
    expect(cleanStoneSlug('Ziarat-White-Marble')).toBe('ziarat-white-marble');
    expect(cleanStoneSlug(['badal-marble', 'x'])).toBe('badal-marble');
    expect(cleanStoneSlug('a')).toBeNull();
    expect(cleanStoneSlug('white marble')).toBeNull();
    expect(cleanStoneSlug(undefined)).toBeNull();
    expect(cleanCitySlug('Rawalpindi')).toBe('rawalpindi');
    expect(cleanCitySlug('x'.repeat(41))).toBeNull();
  });

  it('canonical → render', () => {
    expect(hubResolution('ziarat-white-marble', { status: 'ok', slug: 'ziarat-white-marble' })).toEqual({ kind: 'canonical', slug: 'ziarat-white-marble' });
    expect(hubResolution('ziarat-white-marble', { status: 'ok' })).toEqual({ kind: 'canonical', slug: 'ziarat-white-marble' });
  });

  it('alias → replace with the canonical slug', () => {
    expect(hubResolution('ziarat-white', { status: 'redirect', to: 'ziarat-white-marble' })).toEqual({ kind: 'alias', to: 'ziarat-white-marble' });
    expect(hubResolution('old-name', { status: 'ok', slug: 'new-name' })).toEqual({ kind: 'alias', to: 'new-name' });
  });

  it('gone for retired, unknown and malformed answers (never a redirect loop)', () => {
    expect(hubResolution('zzz-nope', { status: 'gone' })).toEqual({ kind: 'gone' });
    expect(hubResolution(null, { status: 'ok', slug: 'x-y' })).toEqual({ kind: 'gone' });
    expect(hubResolution('a-b', null)).toEqual({ kind: 'gone' });
    expect(hubResolution('a-b', { status: 'redirect' })).toEqual({ kind: 'gone' });
    expect(hubResolution('a-b', { status: 'redirect', to: 'a-b' })).toEqual({ kind: 'gone' });
    expect(hubResolution('a-b', { status: 'redirect', to: '../evil' })).toEqual({ kind: 'gone' });
    expect(hubResolution('a-b', {})).toEqual({ kind: 'gone' });
  });
});
