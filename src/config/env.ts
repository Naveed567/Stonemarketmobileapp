import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { resolveApiUrl } from './env.logic';

/**
 * Everything the app reads from its environment. The API base URL comes from
 * here and nowhere else — never hard-code a host in a screen or a hook.
 */
export const env = {
  apiUrl: resolveApiUrl({ envUrl: process.env.EXPO_PUBLIC_API_URL, isDev: __DEV__, platform: Platform.OS }),
  /** Installed version ("1.0.0") — the native value, falling back to app.config.ts in development. */
  appVersion: Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0',
  /** Android versionCode / iOS build number. */
  buildNumber: Application.nativeBuildVersion ?? null,
  applicationId: Application.applicationId ?? 'pk.stonemarket.app',
  platform: Platform.OS as 'android' | 'ios',
  isDev: __DEV__,
  analyticsEnabled: process.env.EXPO_PUBLIC_ANALYTICS !== 'off',
} as const;
