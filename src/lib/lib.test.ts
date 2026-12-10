import { formatPhoneForDisplay, normalizeIntlPhone, normalizePkPhone, phoneKindOf, phoneProblem, toApiPhone } from './phone';
import { compareVersions, isUpdateAvailable, isUpdateRequired, parseVersion } from './version';

describe('version', () => {
  it('parses dotted numbers and ignores suffixes', () => {
    expect(parseVersion('1.4.0')).toEqual([1, 4, 0]);
    expect(parseVersion('2.0.1-beta.3')).toEqual([2, 0, 1]);
    expect(parseVersion(' 1.2 (34)')).toEqual([1, 2]);
    expect(parseVersion('v1')).toEqual([]);
    expect(parseVersion(null)).toEqual([]);
  });
  it('compares numerically, not as text', () => {
    expect(compareVersions('1.10.0', '1.9.9')).toBe(1);
    expect(compareVersions('1.2', '1.2.0')).toBe(0);
    expect(compareVersions('1.2.0', '1.2.1')).toBe(-1);
    expect(compareVersions('2', '1.99.99')).toBe(1);
  });
  it('forces an update only below the minimum', () => {
    expect(isUpdateRequired('1.0.0', '1.0.1')).toBe(true);
    expect(isUpdateRequired('1.0.1', '1.0.1')).toBe(false);
    expect(isUpdateRequired('1.1.0', '1.0.9')).toBe(false);
  });
  it('never locks the app on an unreadable value', () => {
    expect(isUpdateRequired('1.0.0', null)).toBe(false);
    expect(isUpdateRequired('1.0.0', 'soon')).toBe(false);
    expect(isUpdateRequired('', '2.0.0')).toBe(false);
    expect(isUpdateRequired(undefined, undefined)).toBe(false);
  });
  it('knows when a newer version exists', () => {
    expect(isUpdateAvailable('1.0.0', '1.1.0')).toBe(true);
    expect(isUpdateAvailable('1.1.0', '1.1.0')).toBe(false);
    expect(isUpdateAvailable('1.1.0', null)).toBe(false);
  });
});

describe('phone', () => {
  it('normalises Pakistani mobile numbers to 03…', () => {
    for (const raw of ['03001234567', '0300 1234567', '0300-123-4567', '+92 300 1234567', '923001234567', '00923001234567', '3001234567'])
      expect(normalizePkPhone(raw)).toBe('03001234567');
  });
  it('refuses what is not a PK mobile number', () => {
    for (const raw of ['', '0300123456', '030012345678', '05112345678', '+971501234567', 'abc']) expect(normalizePkPhone(raw)).toBeNull();
  });
  it('normalises international numbers to +digits', () => {
    expect(normalizeIntlPhone('+971 50 123 4567')).toBe('+971501234567');
    expect(normalizeIntlPhone('00971501234567')).toBe('+971501234567');
    expect(normalizeIntlPhone('971501234567')).toBeNull(); // no country-code marker
    expect(normalizeIntlPhone('+12')).toBeNull();
    expect(normalizeIntlPhone('+0123456789')).toBeNull();
  });
  it('gives the API value per kind', () => {
    expect(toApiPhone('0300 1234567', 'pk')).toBe('03001234567');
    expect(toApiPhone('+44 7700 900123', 'intl')).toBe('+447700900123');
    expect(toApiPhone('0300 1234567', 'intl')).toBeNull();
  });
  it('explains what is wrong', () => {
    expect(phoneProblem('', 'pk')).toBe('Enter your phone number');
    expect(phoneProblem('0300', 'pk')).toMatch(/0300 1234567/);
    expect(phoneProblem('12345', 'intl')).toMatch(/country code/);
    expect(phoneProblem('03001234567', 'pk')).toBeNull();
    expect(phoneProblem('+971501234567', 'intl')).toBeNull();
  });
  it('guesses the kind from a prefill', () => {
    expect(phoneKindOf('')).toBe('pk');
    expect(phoneKindOf('03001234567')).toBe('pk');
    expect(phoneKindOf('+92 300 1234567')).toBe('pk');
    expect(phoneKindOf('+971501234567')).toBe('intl');
  });
  it('formats stored numbers for display', () => {
    expect(formatPhoneForDisplay('03001234567')).toBe('0300 1234567');
    expect(formatPhoneForDisplay('923001234567')).toBe('+92 300 1234567');
    expect(formatPhoneForDisplay('971501234567')).toBe('+971501234567');
    expect(formatPhoneForDisplay(null)).toBe('');
  });
});
