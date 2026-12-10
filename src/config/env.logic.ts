/** Production API — also the default of release builds. Overridden by EXPO_PUBLIC_API_URL. */
export const PRODUCTION_API_URL = 'https://api.stonemarket.pk';
/** The Android emulator reaches the computer's localhost at 10.0.2.2. */
export const ANDROID_EMULATOR_API_URL = 'http://10.0.2.2:8080';
export const IOS_SIMULATOR_API_URL = 'http://localhost:8080';

const clean = (url: string): string => url.trim().replace(/\/+$/, '').replace(/\/api$/i, '');

/**
 * EXPO_PUBLIC_API_URL when set (and a valid http/https URL); otherwise the
 * local API in development (per platform) and production in release builds.
 */
export const resolveApiUrl = (input: { envUrl?: string | null; isDev: boolean; platform: string }): string => {
  const fromEnv = input.envUrl ? clean(input.envUrl) : '';
  if (/^https?:\/\/[^\s/]+/i.test(fromEnv)) return fromEnv;
  if (!input.isDev) return PRODUCTION_API_URL;
  return input.platform === 'android' ? ANDROID_EMULATOR_API_URL : IOS_SIMULATOR_API_URL;
};
