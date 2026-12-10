import type { Href, ImperativeRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import { queryClient } from '@/api/query-client';
import { configKeys } from '@/config/hooks';
import { DEFAULT_MOBILE_CONFIG, type MobileConfig } from '@/config/mobile-config';
import { logger } from '@/lib/logger';
import { brandScale } from '@/theme';

/** Route-map paths are plain strings; expo-router's typed `Href` is applied here, in one place. */
export const href = (path: string): Href => path as Href;

/**
 * Leaves a flow for good (after sign-in, sign-out, a mode switch): closes the
 * screens stacked above and puts `path` in their place, so Back does not
 * return to the form that was just completed.
 */
export const resetTo = (router: ImperativeRouter, path: string): void => {
  if (router.canDismiss()) router.dismissAll();
  router.replace(href(path));
};

const webUrls = (): MobileConfig['urls'] => queryClient.getQueryData<MobileConfig>(configKeys.mobile)?.urls ?? DEFAULT_MOBILE_CONFIG.urls;

/** Absolute URL of a page on the buyer site or the seller web app (hosts come from the remote config). */
export const webUrl = (site: 'buyer' | 'seller', path = '/'): string => `${webUrls()[site]}${path.startsWith('/') ? path : `/${path}`}`;

/** Opens a web page in the in-app browser tab (falls back to the system browser). */
export const openWeb = async (url: string): Promise<void> => {
  try {
    await WebBrowser.openBrowserAsync(url, { toolbarColor: brandScale[600], controlsColor: '#FFFFFF', showTitle: true });
  } catch (e) {
    logger.debug('in-app browser failed — using the system browser', { error: String(e) });
    await Linking.openURL(url).catch(() => undefined);
  }
};

/** Opens another app (dialler, WhatsApp, store listing). Returns false when nothing can handle it. */
export const openExternal = async (url: string): Promise<boolean> => {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
};

/** wa.me link to the StoneMarket desk (never to a seller — listings carry no seller contact). */
export const whatsappUrl = (number: string, text?: string): string =>
  `https://wa.me/${number.replace(/[^\d]/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
