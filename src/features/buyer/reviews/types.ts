/**
 * Reviews — shapes of `/api/reviews/*` (docs/mobile/API.md "Reviews"; mirrors
 * the buyer site's shared/components/reviews-section.tsx and review-form.tsx).
 */
import type { FeedPage } from '@/features/buyer/kit';

export interface ReviewMedia {
  id: string;
  type: 'image' | 'video';
  /** Image URL, or the HLS playlist of a video. */
  url: string;
  /** MP4 rendition of a video. */
  fallbackUrl?: string | null;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
  width?: number | null;
  height?: number | null;
}

export interface PublicReview {
  id: string;
  rating: number;
  title?: string | null;
  body: string;
  reviewerName: string;
  reviewerCity?: string | null;
  channel: 'platform' | 'whatsapp' | 'other';
  /** invite / account = from a verified order; open = the public share form. */
  source?: 'invite' | 'account' | 'open';
  createdAt: string;
  media: ReviewMedia[];
}

/** `GET /api/reviews/public`. */
export interface PublicReviewsPage extends FeedPage {
  total: number;
  summary: { average: number | null; count: number };
  reviews: PublicReview[];
}

/** `GET /api/reviews/invite/:token` → `invite`. */
export interface ReviewInvite {
  customerName: string;
  customerCity: string | null;
  channel: string;
  expiresAt: string;
}

/** `GET /api/reviews/eligibility` — the stone-order path only. */
export interface ReviewEligibility {
  eligible: boolean;
  orderRef: string | null;
  alreadyReviewed: boolean;
}

/** `POST /api/reviews/upload-image` → `media`. */
export interface UploadedReviewImage {
  id: string;
  url: string;
}
