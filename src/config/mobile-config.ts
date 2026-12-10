/**
 * `GET /api/mobile/config` — remote settings for the app. The endpoint may be
 * missing (older API) or unreachable; `normalizeMobileConfig` turns ANY answer
 * into a complete, safe value: every vertical off (stone is always on), no
 * minimum version, the public web URLs.
 */
import { isUpdateAvailable, isUpdateRequired } from '@/lib/version';

export const VERTICAL_KEYS = ['machinery', 'blocks', 'furniture', 'services', 'supplies'] as const;
export type VerticalKey = (typeof VERTICAL_KEYS)[number];

export interface MobileFlags extends Record<VerticalKey, boolean> {
  showcase: boolean;
  push: boolean;
}

export interface MobileConfig {
  minVersion: { android: string | null; ios: string | null };
  latestVersion: { android: string | null; ios: string | null };
  storeUrls: { android: string | null; ios: string | null };
  flags: MobileFlags;
  whatsappNumber: string | null;
  supportPhone: string | null;
  urls: { buyer: string; seller: string; terms: string | null; privacy: string | null; sellerTerms: string | null; guarantee: string | null };
  /** Days the team takes to act on an account deletion request. */
  accountDeletionDays: number;
}

export const DEFAULT_MOBILE_CONFIG: MobileConfig = {
  minVersion: { android: null, ios: null },
  latestVersion: { android: null, ios: null },
  storeUrls: { android: null, ios: null },
  flags: { machinery: false, blocks: false, furniture: false, services: false, supplies: false, showcase: false, push: false },
  whatsappNumber: null,
  supportPhone: null,
  urls: {
    buyer: 'https://stonemarket.pk',
    seller: 'https://seller.stonemarket.pk',
    terms: null,
    privacy: 'https://stonemarket.pk/privacy',
    sellerTerms: null,
    guarantee: 'https://stonemarket.pk/guarantee',
  },
  accountDeletionDays: 30,
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const httpUrl = (v: unknown): string | null => {
  const s = text(v);
  return s && /^https:\/\/[^\s]+$/i.test(s) ? s.replace(/\/+$/, '') : null;
};
/** `latestVersion` may be one string for both stores or `{ android, ios }`. */
const perPlatform = (v: unknown, read: (x: unknown) => string | null) => {
  if (isRecord(v)) return { android: read(v.android), ios: read(v.ios) };
  const both = read(v);
  return { android: both, ios: both };
};

export const normalizeMobileConfig = (raw: unknown): MobileConfig => {
  const body = isRecord(raw) ? (isRecord(raw.config) ? raw.config : raw) : {};
  const flagsIn = isRecord(body.flags) ? body.flags : {};
  const urlsIn = isRecord(body.urls) ? body.urls : {};
  const flags = { ...DEFAULT_MOBILE_CONFIG.flags };
  for (const key of Object.keys(flags) as (keyof MobileFlags)[]) flags[key] = flagsIn[key] === true;
  return {
    minVersion: perPlatform(body.minVersion, text),
    latestVersion: perPlatform(body.latestVersion, text),
    storeUrls: perPlatform(body.storeUrls, httpUrl),
    flags,
    whatsappNumber: text(body.whatsappNumber)?.replace(/[^\d]/g, '') || null,
    supportPhone: text(body.supportPhone),
    urls: {
      buyer: httpUrl(urlsIn.buyer) ?? DEFAULT_MOBILE_CONFIG.urls.buyer,
      seller: httpUrl(urlsIn.seller) ?? DEFAULT_MOBILE_CONFIG.urls.seller,
      terms: httpUrl(urlsIn.terms),
      privacy: httpUrl(urlsIn.privacy) ?? DEFAULT_MOBILE_CONFIG.urls.privacy,
      sellerTerms: httpUrl(urlsIn.sellerTerms),
      guarantee: httpUrl(urlsIn.guarantee) ?? DEFAULT_MOBILE_CONFIG.urls.guarantee,
    },
    accountDeletionDays:
      typeof body.accountDeletionDays === 'number' && body.accountDeletionDays >= 1 && body.accountDeletionDays <= 365
        ? Math.round(body.accountDeletionDays)
        : DEFAULT_MOBILE_CONFIG.accountDeletionDays,
  };
};

export type UpdateState = 'required' | 'available' | 'none';

/** Force-update gate: `required` blocks the app, `available` is a soft hint. */
export const updateStateFor = (config: MobileConfig, platform: 'android' | 'ios', installed: string): UpdateState => {
  if (isUpdateRequired(installed, config.minVersion[platform])) return 'required';
  if (isUpdateAvailable(installed, config.latestVersion[platform])) return 'available';
  return 'none';
};

export type LiveCounts = Partial<Record<VerticalKey, number>>;
export type VerticalVisibility = Record<VerticalKey | 'stone', boolean>;

/**
 * The web's chrome rule (`applyLiveCounts`): a section appears in menus, chips
 * and doors only while its flag is on AND it has at least one live item.
 * Stone is always there.
 */
export const visibleVerticals = (flags: MobileFlags, live: LiveCounts | null | undefined): VerticalVisibility => {
  const out = { stone: true } as VerticalVisibility;
  for (const key of VERTICAL_KEYS) out[key] = flags[key] && (live?.[key] ?? 0) >= 1;
  return out;
};
