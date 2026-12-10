/**
 * Funnel events — the same tiny, homegrown pipeline as the web
 * (`apps/user-ui/src/utils/events.ts` → `POST /api/events`): fire-and-forget,
 * batched (≤ 20), allowlisted names only, no analytics SDK. The endpoint is
 * public and accepts any client, so mobile events land in the same table with
 * `meta.client = "mobile"`.
 *
 * Analytics must never break the app: nothing here throws.
 */
import { AppState } from 'react-native';

import { api } from '@/api';
import { env } from '@/config/env';

import { logger } from './logger';

/** Names the API accepts (EVENT_NAMES in the API's events.controller) — others are dropped server-side. */
export type AppEventName =
  | 'upload_started'
  | 'upload_failed'
  | 'upload_completed'
  | 'trim_used'
  | 'encode_failed'
  | 'video_first_frame'
  | 'video_stalled'
  | 'video_error_shown'
  | 'reel_watched'
  | 'inquiry_from_reel'
  | 'listing_shared'
  | 'listing_cta_clicked';

export type CtaName = 'inquiry' | 'whatsapp' | 'call' | 'share';
export type EventVertical = 'stone' | 'machinery' | 'blocks' | 'furniture' | 'services' | 'supplies';

interface QueuedEvent {
  name: AppEventName;
  listingId?: string;
  mediaId?: string;
  meta?: Record<string, unknown>;
}

const BATCH_LIMIT = 20;
const FLUSH_INTERVAL_MS = 5000;
const MAX_QUEUE = 200;

const queue: QueuedEvent[] = [];
const sessionId = `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
let started = false;

const flush = (): void => {
  try {
    while (queue.length > 0) {
      const events = queue.splice(0, BATCH_LIMIT);
      void api.post('/api/events', { auth: 'none', body: { sessionId, events }, timeoutMs: 8000 }).catch(() => undefined);
    }
  } catch {
    // drop the batch rather than surface an error
  }
};

const ensureStarted = (): void => {
  if (started) return;
  started = true;
  setInterval(() => {
    if (queue.length > 0) flush();
  }, FLUSH_INTERVAL_MS);
  // The last batch goes out when the app leaves the foreground.
  AppState.addEventListener('change', (status) => {
    if (status !== 'active') flush();
  });
};

/** Queue a funnel event. Safe to call anywhere. */
export const trackEvent = (name: AppEventName, data: { listingId?: string; mediaId?: string; meta?: Record<string, unknown> } = {}): void => {
  try {
    logger.debug(`event ${name}`, data);
    if (!env.analyticsEnabled || queue.length >= MAX_QUEUE) return;
    queue.push({
      name,
      ...(data.listingId ? { listingId: data.listingId } : {}),
      ...(data.mediaId ? { mediaId: data.mediaId } : {}),
      meta: { ...data.meta, client: 'mobile', platform: env.platform, appVersion: env.appVersion },
    });
    ensureStarted();
  } catch {
    // never throw from analytics
  }
};

/** A tap on a listing CTA — the "clicks" figure in the web reports. */
export const trackCta = (listingId: string, cta: CtaName, vertical: EventVertical, meta: Record<string, unknown> = {}): void =>
  trackEvent('listing_cta_clicked', { listingId, meta: { cta, vertical, ...meta } });
