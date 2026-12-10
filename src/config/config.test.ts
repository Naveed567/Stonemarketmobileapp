import { ANDROID_EMULATOR_API_URL, IOS_SIMULATOR_API_URL, PRODUCTION_API_URL, resolveApiUrl } from './env.logic';
import { DEFAULT_MOBILE_CONFIG, normalizeMobileConfig, updateStateFor, visibleVerticals } from './mobile-config';

describe('resolveApiUrl', () => {
  it('uses EXPO_PUBLIC_API_URL when it is a valid URL', () => {
    expect(resolveApiUrl({ envUrl: 'http://192.168.1.20:8080/', isDev: true, platform: 'android' })).toBe('http://192.168.1.20:8080');
    expect(resolveApiUrl({ envUrl: ' https://api.stonemarket.pk/api ', isDev: false, platform: 'ios' })).toBe('https://api.stonemarket.pk');
  });
  it('defaults to the local API in development, per platform', () => {
    expect(resolveApiUrl({ envUrl: '', isDev: true, platform: 'android' })).toBe(ANDROID_EMULATOR_API_URL);
    expect(resolveApiUrl({ envUrl: undefined, isDev: true, platform: 'ios' })).toBe(IOS_SIMULATOR_API_URL);
  });
  it('defaults to production in a release build', () => {
    expect(resolveApiUrl({ envUrl: null, isDev: false, platform: 'android' })).toBe(PRODUCTION_API_URL);
    expect(resolveApiUrl({ envUrl: 'not a url', isDev: false, platform: 'android' })).toBe(PRODUCTION_API_URL);
  });
});

describe('normalizeMobileConfig', () => {
  it('gives safe defaults for a missing or broken answer', () => {
    for (const raw of [null, undefined, '', '<html>', 42, [], {}]) expect(normalizeMobileConfig(raw)).toEqual(DEFAULT_MOBILE_CONFIG);
    expect(Object.values(DEFAULT_MOBILE_CONFIG.flags).every((v) => v === false)).toBe(true);
  });
  it('reads the documented shape', () => {
    const config = normalizeMobileConfig({
      success: true,
      minVersion: { android: '1.2.0', ios: '1.1.0' },
      latestVersion: '1.4.0',
      storeUrls: { android: 'https://play.google.com/store/apps/details?id=pk.stonemarket.app', ios: 'http://insecure.example' },
      flags: { machinery: true, blocks: false, furniture: true, services: 'true', supplies: 1, showcase: true, push: true, unknown: true },
      whatsappNumber: '+92 300 1234567',
      supportPhone: ' 051-1234567 ',
      urls: { buyer: 'https://stonemarket.pk/', seller: 'javascript:alert(1)', terms: null, privacy: 'ftp://x' },
    });
    expect(config.minVersion).toEqual({ android: '1.2.0', ios: '1.1.0' });
    expect(config.latestVersion).toEqual({ android: '1.4.0', ios: '1.4.0' });
    expect(config.storeUrls).toEqual({ android: 'https://play.google.com/store/apps/details?id=pk.stonemarket.app', ios: null });
    // only a literal `true` switches a flag on
    expect(config.flags).toEqual({ machinery: true, blocks: false, furniture: true, services: false, supplies: false, showcase: true, push: true });
    expect(config.whatsappNumber).toBe('923001234567');
    expect(config.supportPhone).toBe('051-1234567');
    expect(config.urls).toEqual({ ...DEFAULT_MOBILE_CONFIG.urls, buyer: 'https://stonemarket.pk' });
    expect(config.accountDeletionDays).toBe(30);
  });
  it('accepts the payload wrapped in `config`', () => {
    expect(normalizeMobileConfig({ success: true, config: { flags: { blocks: true } } }).flags.blocks).toBe(true);
  });
});

describe('updateStateFor', () => {
  const config = normalizeMobileConfig({ minVersion: { android: '1.2.0', ios: '1.0.0' }, latestVersion: { android: '1.5.0', ios: '1.5.0' } });
  it('requires an update below the platform minimum', () => {
    expect(updateStateFor(config, 'android', '1.1.9')).toBe('required');
    expect(updateStateFor(config, 'ios', '1.1.9')).toBe('available');
  });
  it('offers an update below the latest version', () => {
    expect(updateStateFor(config, 'android', '1.2.0')).toBe('available');
    expect(updateStateFor(config, 'android', '1.5.0')).toBe('none');
  });
  it('never gates on the defaults', () => {
    expect(updateStateFor(DEFAULT_MOBILE_CONFIG, 'android', '0.0.1')).toBe('none');
  });
});

describe('visibleVerticals (chrome rule)', () => {
  const flags = { ...DEFAULT_MOBILE_CONFIG.flags, machinery: true, furniture: true, blocks: true };
  it('shows a section only with its flag on AND at least one live item; stone always', () => {
    expect(visibleVerticals(flags, { machinery: 4, furniture: 0, services: 9 })).toEqual({
      stone: true,
      machinery: true,
      blocks: false, // flag on, nothing live
      furniture: false, // flag on, zero live
      services: false, // live items but flag off
      supplies: false,
    });
  });
  it('shows only stone before the counts arrive', () => {
    expect(visibleVerticals(flags, null)).toEqual({ stone: true, machinery: false, blocks: false, furniture: false, services: false, supplies: false });
  });
});
