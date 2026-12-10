import * as SecureStore from 'expo-secure-store';

import { logger } from './logger';

/**
 * Small encrypted key-value store (Android Keystore / iOS Keychain).
 * Used for session tokens and the few preferences the app keeps. Values must
 * stay small (well under 2 KB). Never throws — a storage failure reads as "nothing stored".
 */
export const secureStorage = {
  async get(key: string): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(key);
    } catch (e) {
      logger.warn(`storage: could not read ${key}`, { error: String(e) });
      return null;
    }
  },
  async set(key: string, value: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(key, value);
    } catch (e) {
      logger.warn(`storage: could not write ${key}`, { error: String(e) });
    }
  },
  async remove(key: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch (e) {
      logger.warn(`storage: could not delete ${key}`, { error: String(e) });
    }
  },
};

/** Storage keys — SecureStore allows letters, digits, ".", "-" and "_". */
export const STORAGE_KEYS = {
  session: (role: 'buyer' | 'seller') => `sm.session.${role}`,
  mode: 'sm.mode',
  visitorId: 'sm.visitor-id',
} as const;
