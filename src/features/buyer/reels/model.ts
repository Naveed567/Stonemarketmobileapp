/**
 * Reels — the pure rules of the feed: which reel is active, where the feed
 * starts (`/reels?start=<listing id>`), when a video may play, the request
 * params of `GET /api/recommend/reels` (paged by `exclude`, ranked with the
 * taste kept ON THE DEVICE) and the taste rules themselves — a port of the
 * buyer site's `utils/reel-taste.ts`. Tested in model.test.ts.
 */
import type { ListingMedia, PublicListing } from '@/features/listings/types';

export const REELS_PAGE_SIZE = 8;
/** Ids already shown in this feed that are sent back as `exclude` (newest kept). */
export const EXCLUDE_MAX = 150;
/** Ask for the next page when this many reels are left below the active one. */
export const LOAD_AHEAD = 3;

/* ───────── which reel ───────── */

/** The reel a vertical paging list rests on at `offsetY` (each page is `pageHeight` tall). */
export const activeIndexAt = (offsetY: number, pageHeight: number, count: number): number => {
  if (!(pageHeight > 0) || count <= 0 || !Number.isFinite(offsetY)) return 0;
  return Math.min(Math.max(Math.round(offsetY / pageHeight), 0), count - 1);
};

export const shouldLoadMore = (activeIndex: number, count: number): boolean => count > 0 && activeIndex >= count - LOAD_AHEAD;

/** A 24-hex listing id from `?start=` (a slug ending in the id works too), else null. */
export const startIdOf = (param: string | string[] | null | undefined): string | null =>
  /([a-f0-9]{24})$/.exec(String((Array.isArray(param) ? param[0] : param) ?? '').trim())?.[1] ?? null;

/**
 * The feed's rows: the listing the buyer came from first (when `start` is
 * given and it loaded), then the pages in order, each listing once.
 */
export const reelItems = <T extends { id: string }>(start: T | null | undefined, pages: readonly (readonly T[])[] | undefined): T[] => {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of [...(start ? [start] : []), ...(pages ?? []).flat()]) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
};

/** Where the list opens: on the start listing when it is among the rows, else the top. */
export const startIndexOf = (items: readonly { id: string }[], startId: string | null | undefined): number => Math.max(0, startId ? items.findIndex((i) => i.id === startId) : 0);

/* ───────── playback ───────── */

export const reelVideo = (listing: Pick<PublicListing, 'media'>): ListingMedia | null => listing.media?.find((m) => m.type === 'video' && !!m.url) ?? null;

/** The still shown until the first frame: the listing's cover, else the video's thumbnail. */
export const reelPoster = (listing: Pick<PublicListing, 'media' | 'coverUrl'>): string | null => listing.coverUrl ?? reelVideo(listing)?.thumbnailUrl ?? null;

export interface NetState {
  type?: string | null;
  isConnected?: boolean | null;
  details?: { isConnectionExpensive?: boolean | null } | null;
}

/**
 * The app has no data-saver setting, so the connection decides: video starts by
 * itself on Wi-Fi / ethernet and never on mobile data or any connection the OS
 * marks as metered ("expensive"). Unknown (not reported yet) = wait.
 */
export const autoplayAllowed = (net: NetState | null | undefined): boolean => {
  const type = net?.type ?? 'unknown';
  if (type === 'cellular' || type === 'unknown' || type === 'none') return false;
  return net?.details?.isConnectionExpensive !== true;
};

export interface PlaybackInput {
  /** This reel is the one on screen. */
  active: boolean;
  /** The reels screen is the focused screen. */
  focused: boolean;
  /** The app is in the foreground. */
  appActive: boolean;
  /** The buyer tapped to pause. */
  paused: boolean;
  autoplay: boolean;
  /** The buyer tapped Play on this reel (needed when autoplay is off). */
  started: boolean;
}

/** ONE player exists at a time: it is mounted for the active reel only, while the screen is in front. */
export const playerMounted = (p: Pick<PlaybackInput, 'active' | 'focused' | 'autoplay' | 'started'>): boolean => p.active && p.focused && (p.autoplay || p.started);

export const shouldPlay = (p: PlaybackInput): boolean => playerMounted(p) && p.appActive && !p.paused;

/** How much of a reel was seen while active: furthest point + completed loops. */
export interface Seen {
  fraction: number;
  loops: number;
  last: number;
}
export const NOT_SEEN: Seen = { fraction: 0, loops: 0, last: 0 };

/** Folds one playback position (0–1) into what was seen; a jump back from near the end is a loop. */
export const seenAfter = (seen: Seen, fraction: number): Seen => {
  if (!Number.isFinite(fraction) || fraction < 0) return seen;
  const f = Math.min(fraction, 1);
  return { loops: seen.loops + (f + 0.5 < seen.last && seen.last > 0.8 ? 1 : 0), last: f, fraction: Math.max(seen.fraction, f) };
};

/* ───────── taste (kept on the device) ─────────
 * Signals → points per reel:
 *   swiped away < 2 s (and < 25 % seen)  −1   ("skipped")
 *   watched ≥ 50 % or ≥ 8 s              +1
 *   watched to the end / looped          +1.5
 *   opened the listing                   +2
 *   shared                               +2.5
 *   sent a message (inquiry)             +3
 * Points add up per listing; older signals count less (half-life 3 days).
 */

export const REEL_TASTE_MAX = 80;
export const TASTE_HALF_LIFE_MS = 3 * 24 * 60 * 60 * 1000;

export interface TasteEntry {
  id: string;
  points: number;
  /** ms since epoch of the latest signal. */
  at: number;
}

export type ReelSignal = { kind: 'watch'; ms: number; fraction: number; loops: number } | { kind: 'details' | 'share' | 'inquiry' };

export const signalPoints = (s: ReelSignal): number => {
  switch (s.kind) {
    case 'inquiry':
      return 3;
    case 'share':
      return 2.5;
    case 'details':
      return 2;
    case 'watch':
      if (s.loops > 0 || s.fraction >= 0.95) return 1.5;
      if (s.fraction >= 0.5 || s.ms >= 8000) return 1;
      if (s.ms < 2000 && s.fraction < 0.25) return -1;
      return 0;
  }
};

/** Add one signal; newest entries first, capped. */
export const addSignal = (list: readonly TasteEntry[], id: string, signal: ReelSignal, now: number): TasteEntry[] => {
  const pts = signalPoints(signal);
  if (!id || pts === 0) return [...list];
  const prev = list.find((e) => e.id === id);
  const next: TasteEntry = { id, points: (prev?.points ?? 0) + pts, at: now };
  return [next, ...list.filter((e) => e.id !== id)].slice(0, REEL_TASTE_MAX);
};

const decay = (e: TasteEntry, now: number) => 0.5 ** (Math.max(0, now - e.at) / TASTE_HALF_LIFE_MS);

/** The ids to send: liked = positive points, strongest (after decay) first; skipped = negative points, newest first. */
export const tasteParams = (list: readonly TasteEntry[], now: number, maxLiked = 12, maxSkipped = 20): { liked: string[]; skipped: string[] } => {
  const liked = list
    .filter((e) => e.points > 0)
    .map((e) => ({ id: e.id, w: e.points * decay(e, now) }))
    .sort((a, b) => b.w - a.w || (a.id < b.id ? -1 : 1))
    .map((e) => e.id);
  const skipped = list.filter((e) => e.points < 0).map((e) => e.id);
  return { liked: liked.slice(0, maxLiked), skipped: skipped.slice(0, maxSkipped) };
};

/* ───────── the request ───────── */

/** Query of `GET /api/recommend/reels` for the NEXT page: the city, the taste as it is now, everything already shown. */
export const reelsQuery = (input: { city?: string | null; taste: readonly TasteEntry[]; shown: readonly string[]; now: number }): Record<string, string | number> => {
  const { liked, skipped } = tasteParams(input.taste, input.now);
  const exclude = input.shown.slice(-EXCLUDE_MAX);
  const city = input.city?.trim();
  return {
    ...(city ? { city } : {}),
    sort: 'for_you',
    limit: REELS_PAGE_SIZE,
    ...(liked.length ? { liked: liked.join(',') } : {}),
    ...(skipped.length ? { skipped: skipped.join(',') } : {}),
    ...(exclude.length ? { exclude: exclude.join(',') } : {}),
  };
};
