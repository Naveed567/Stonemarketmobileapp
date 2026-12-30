/**
 * Reviews — the pure rules: which of the API's submission paths a screen is on
 * (invite token · signed-in buyer with a delivered order · service booking ·
 * open), the form's validation with the site's wording, the request body, the
 * card texts. Tested in model.test.ts.
 */
import type { PublicReview } from './types';

export const REVIEWS_PAGE_SIZE = 20;
export const REVIEW_TITLE_MAX = 80;
export const REVIEW_BODY_MAX = 1200;
export const REVIEW_BODY_MIN = 10;
export const REVIEW_NAME_MAX = 80;
export const REVIEW_CITY_MAX = 60;
export const REVIEW_MAX_IMAGES = 5;
export const REVIEW_MAX_VIDEO_SECONDS = 60;
export const REVIEW_MAX_VIDEO_BYTES = 150 * 1024 * 1024;
/** A card shows this much of a long review until "Read more". */
export const REVIEW_CLAMP = 180;

/* ───────── the public list ───────── */

/** "Ordered on…" is a verified-order claim — never shown for open reviews. */
export const channelChip = (review: Pick<PublicReview, 'source' | 'channel'>): string | null => {
  if (review.source === 'open') return null;
  return review.channel === 'whatsapp' ? 'Ordered on WhatsApp' : review.channel === 'platform' ? 'Ordered on StoneMarket' : null;
};

export const clampBody = (body: string, expanded: boolean): { text: string; clamped: boolean } => {
  const text = String(body ?? '');
  const clamped = !expanded && text.length > REVIEW_CLAMP;
  return { text: clamped ? `${text.slice(0, REVIEW_CLAMP)}…` : text, clamped };
};

/** "from 12 buyer reviews". */
export const reviewCountText = (count: number): string => `from ${count.toLocaleString('en-US')} buyer review${count === 1 ? '' : 's'}`;

/** 4.66 → "4.7"; null when there is no average yet. */
export const averageText = (average: number | null | undefined): string | null => (typeof average === 'number' && Number.isFinite(average) ? average.toFixed(1) : null);

/** Whole stars to fill for a rating (1–5). */
export const filledStars = (rating: number | null | undefined): number => Math.min(5, Math.max(0, Math.round(Number(rating) || 0)));

export const starsLabel = (rating: number): string => `${filledStars(rating)} out of 5 stars`;
export const starLabel = (n: number): string => `${n} star${n > 1 ? 's' : ''}`;

/* ───────── which path ───────── */

const HEX24 = /^[a-f0-9]{24}$/;
const one = (v: string | string[] | null | undefined): string => String((Array.isArray(v) ? v[0] : v) ?? '').trim();

/** An invite token is 64 lower-case hex characters. */
export const inviteTokenOf = (param: string | string[] | null | undefined): string | null => {
  const token = one(param).toLowerCase();
  return /^[a-f0-9]{64}$/.test(token) ? token : null;
};

export interface WriteParams {
  orderId: string | null;
  bookingId: string | null;
  vertical: string | null;
}

/** `/review?orderId=…&bookingId=…&vertical=…` — ids that are not ids are dropped. */
export const parseWriteParams = (params: Record<string, string | string[] | undefined>): WriteParams => {
  const orderId = one(params.orderId).toLowerCase();
  const bookingId = one(params.bookingId).toLowerCase();
  const vertical = one(params.vertical).toLowerCase();
  return { orderId: HEX24.test(orderId) ? orderId : null, bookingId: HEX24.test(bookingId) ? bookingId : null, vertical: vertical || null };
};

/**
 * - `invite`  — a one-time link; no account needed; verified; photos + video.
 * - `booking` — a signed-in buyer rating the provider of a completed service booking.
 * - `account` — a signed-in buyer with a delivered / settled stone order; verified; photos + video.
 * - `open`    — anyone; stars + text only.
 */
export type ReviewPath = 'invite' | 'booking' | 'account' | 'open';

export const reviewPathOf = (input: { token?: string | null; bookingId?: string | null; signedIn: boolean; eligible: boolean }): ReviewPath =>
  input.token ? 'invite' : input.bookingId ? 'booking' : input.signedIn && input.eligible ? 'account' : 'open';

/** Media uploads exist on the invite and the account path only (the API ignores media on an open review). */
export const allowsMedia = (path: ReviewPath): boolean => path === 'invite' || path === 'account';

/** The order screen's "Rate your experience": a delivered / settled order of a buyer who has not reviewed yet. */
export const showReviewCta = (status: string | null | undefined, eligible: boolean | null | undefined): boolean => eligible === true && (status === 'delivered' || status === 'settled');

/* ───────── the form ───────── */

export interface ReviewForm {
  /** 0 = not rated yet. */
  rating: number;
  title: string;
  body: string;
  name: string;
  city: string;
  consent: boolean;
}

export const emptyReviewForm = (prefill: { name?: string | null; city?: string | null } = {}, path: ReviewPath = 'open'): ReviewForm => ({
  rating: 0,
  title: '',
  body: '',
  name: prefill.name?.trim().slice(0, REVIEW_NAME_MAX) ?? '',
  city: prefill.city?.trim().slice(0, REVIEW_CITY_MAX) ?? '',
  // The site's provider-review form starts with the box ticked; the others ask for the tick.
  consent: path === 'booking',
});

export type VideoPhase = 'uploading' | 'processing' | 'error';

export interface ReviewProblems {
  rating?: string;
  body?: string;
  name?: string;
  consent?: string;
  video?: string;
}

/** The site's checks, in its order and wording (the booking form has its own lines). */
export const reviewProblems = (form: ReviewForm, path: ReviewPath, video: VideoPhase | null = null): ReviewProblems => {
  const booking = path === 'booking';
  const problems: ReviewProblems = {};
  if (!(form.rating >= 1 && form.rating <= 5)) problems.rating = booking ? 'Pick a star rating.' : 'Tap the stars to rate your experience.';
  if (form.body.trim().length < REVIEW_BODY_MIN) problems.body = booking ? 'Write at least a sentence about the work.' : 'Tell us a little more — at least a sentence.';
  if (!form.name.trim()) problems.name = booking ? 'Add your name.' : 'Your name is required.';
  if (!form.consent) problems.consent = booking ? 'Tick the box so we may publish your review.' : 'Please tick the consent box so we may show your review.';
  if (video === 'error') problems.video = 'Remove the failed video (or retry) before submitting.';
  return problems;
};

/** The first problem — what the toast says. */
export const firstProblem = (problems: ReviewProblems): string | null => problems.rating ?? problems.body ?? problems.name ?? problems.consent ?? problems.video ?? null;

export const consentText = (path: ReviewPath): string =>
  path === 'booking'
    ? "StoneMarket may publish this review with my name and city on the provider's page."
    : allowsMedia(path)
      ? 'StoneMarket may show this review and my photos/video publicly on the site and in marketing.'
      : 'StoneMarket may show this review publicly on the site and in marketing.';

export interface ReviewBody {
  token?: string;
  bookingId?: string;
  rating: number;
  title?: string;
  body: string;
  reviewerName: string;
  reviewerCity?: string;
  consentPublic: true;
  mediaIds?: string[];
}

/** `POST /api/reviews` body. The honeypot field `website` is never sent. */
export const reviewBody = (form: ReviewForm, target: { path: ReviewPath; token?: string | null; bookingId?: string | null; mediaIds?: readonly string[] }): ReviewBody => {
  const title = form.title.trim().slice(0, REVIEW_TITLE_MAX);
  const city = form.city.trim().slice(0, REVIEW_CITY_MAX);
  const mediaIds = allowsMedia(target.path) ? [...new Set(target.mediaIds ?? [])].filter(Boolean) : [];
  return {
    ...(target.path === 'invite' && target.token ? { token: target.token } : {}),
    ...(target.path === 'booking' && target.bookingId ? { bookingId: target.bookingId } : {}),
    rating: Math.round(form.rating),
    ...(title ? { title } : {}),
    body: form.body.trim().slice(0, REVIEW_BODY_MAX),
    reviewerName: form.name.trim().slice(0, REVIEW_NAME_MAX),
    ...(city ? { reviewerCity: city } : {}),
    consentPublic: true,
    ...(mediaIds.length ? { mediaIds } : {}),
  };
};

/* ───────── media limits ───────── */

export const photoSlotsLeft = (uploaded: number, uploading = 0): number => Math.max(0, REVIEW_MAX_IMAGES - uploaded - uploading);

/** `null` = fine. The site's limits: 150 MB, 60 seconds (a second of slack for container rounding). */
export const reviewVideoRejection = (video: { bytes?: number | null; durationMs?: number | null }): string | null => {
  if (typeof video.bytes === 'number' && video.bytes > REVIEW_MAX_VIDEO_BYTES) return 'Video is over 150 MB — trim it in your gallery app first.';
  if (typeof video.durationMs === 'number' && video.durationMs > (REVIEW_MAX_VIDEO_SECONDS + 0.9) * 1000) return `Keep the video under ${REVIEW_MAX_VIDEO_SECONDS} seconds.`;
  return null;
};

/** "42%" · "Processing…" · "Failed". */
export const videoStatusText = (phase: VideoPhase, percent: number): string => (phase === 'uploading' ? `${Math.min(100, Math.max(0, Math.round(percent)))}%` : phase === 'processing' ? 'Processing…' : 'Failed');

/* ───────── WhatsApp lines to the StoneMarket desk ───────── */

export const ASK_VERIFIED_LINK_TEXT = 'Salam! Maine StoneMarket se order kiya tha — review link bhej dein?';
export const ASK_NEW_LINK_TEXT = 'Salam! Mera review link expire ho gaya — naya link bhej dein?';
/** `siteUrl` = the buyer site (from the remote config — never a host written here). */
export const shareStoneMarketText = (siteUrl: string): string => `Pathar chahiye? StoneMarket dekhen — real videos, seller rates, buyer guarantee: ${siteUrl.replace(/\/+$/, '')}`;
