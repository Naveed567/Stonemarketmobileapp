/**
 * Expo push (web repo `docs/mobile/API.md` §4 "Push"). The notifications
 * runtime calls `registerPushDevice` after sign-in, after a new session token
 * and on app start; sign-out sends the device token with `POST /api/auth/logout`
 * (`session/actions.ts`).
 *
 * Nothing here throws to the caller in a way that matters: push is an extra,
 * the in-app inbox works without it. Registration is skipped (quietly) on an
 * emulator without Play services, when the build has no EAS project id, or
 * when the person refused the permission.
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
import { Platform } from 'react-native';

import { isExpoPushToken } from '@shared/mobile-schema';

import { api } from '@/api';
import { env } from '@/config/env';
import { logger } from '@/lib/logger';
import { pushToken } from '@/lib/push-token';
import { brandScale } from '@/theme';
import { sessionState, type Role } from '@/session';

import { permissionStep } from './push.logic';

/** The channel the API addresses (`channelId: "default"`). */
export const PUSH_CHANNEL = 'default';

let handlerSet = false;

/** While the app is open a push still shows as a banner (the inbox updates through the stream at the same time). */
export const setupPushPresentation = (): void => {
  if (handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
};

const ensureChannel = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(PUSH_CHANNEL, {
    name: 'StoneMarket updates',
    description: 'Inquiries, orders, bookings and account messages.',
    importance: AndroidImportance.HIGH,
    lightColor: brandScale[600],
  });
};

const projectId = (): string | null => {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: unknown } } | undefined;
  const id = extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  return typeof id === 'string' && id ? id : null;
};

/** Permission (asked once, a refusal is respected) → channel → Expo token. Null when push cannot work here. */
const obtainToken = async (): Promise<string | null> => {
  if (!Device.isDevice) return null;
  const id = projectId();
  if (!id) {
    logger.debug('push: no EAS project id in this build — skipped');
    return null;
  }
  // Android 13+ shows the permission prompt only once a channel exists.
  await ensureChannel();
  let step = permissionStep(await Notifications.getPermissionsAsync());
  if (step === 'ask') step = permissionStep(await Notifications.requestPermissionsAsync());
  if (step !== 'granted') return null;
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId: id });
  return isExpoPushToken(data) ? data : null;
};

let pending: Promise<string | null> | null = null;

/** `POST /api/notifications/devices` — an upsert; a token registered to another account moves to this one. */
export const registerPushDevice = async (role: Role): Promise<void> => {
  setupPushPresentation();
  pending ??= obtainToken().finally(() => {
    pending = null;
  });
  const token = await pending;
  if (!token) return;
  pushToken.set(token);
  if (!sessionState().sessions[role]) return;
  await api.post('/api/notifications/devices', {
    auth: role,
    body: { token, platform: env.platform, appVersion: env.appVersion },
    timeoutMs: 10_000,
  });
};

/**
 * `DELETE /api/notifications/devices`. Only works while the role's session is
 * still stored; a normal sign-out removes the device through `logout` instead.
 */
export const unregisterPushDevice = async (role: Role): Promise<void> => {
  const token = pushToken.get();
  if (!token || !sessionState().sessions[role]) return;
  await api.delete('/api/notifications/devices', { auth: role, body: { token }, timeoutMs: 6000 });
};
