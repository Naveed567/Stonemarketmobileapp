import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as tus from 'tus-js-client';

import { api, formDataOf, type AuthMode } from '@/api';
import { usePagedFeed } from '@/features/buyer/kit';
import { TUS_RETRY_DELAYS, tusHeaders, type BunnyUploadSession } from '@/features/media/upload-machine';
import { privateKey, useIsSignedIn } from '@/session';

import { REVIEWS_PAGE_SIZE, type ReviewBody } from './model';
import type { PublicReviewsPage, ReviewEligibility, ReviewInvite, UploadedReviewImage } from './types';

export const reviewKeys = {
  public: ['reviews', 'public'] as const,
  invite: (token: string) => ['reviews', 'invite', token] as const,
  eligibility: privateKey('buyer', 'review-eligibility'),
};

/** Approved reviews, featured first then newest (`GET /api/reviews/public`). */
export const usePublicReviews = () =>
  usePagedFeed(reviewKeys.public, (page, signal) => api.get<PublicReviewsPage>('/api/reviews/public', { auth: 'none', signal, query: { page, limit: REVIEWS_PAGE_SIZE } }), { staleTime: 5 * 60_000 });

/** Who a one-time review link is for (`GET /api/reviews/invite/:token`); a 404 = invalid, used or expired. */
export const useReviewInvite = (token: string | null) =>
  useQuery({
    queryKey: reviewKeys.invite(token ?? ''),
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
    queryFn: async ({ signal }) => (await api.get<{ invite: ReviewInvite }>(`/api/reviews/invite/${token}`, { auth: 'none', signal })).invite,
  });

/**
 * `GET /api/reviews/eligibility` — the signed-in buyer has a delivered / settled
 * stone order and has not reviewed yet. Drives the verified account path and
 * the order screen's "Rate your experience".
 */
export const useReviewEligibility = () => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: reviewKeys.eligibility,
    enabled: signedIn,
    retry: false,
    queryFn: ({ signal }) => api.get<ReviewEligibility>('/api/reviews/eligibility', { auth: 'buyer', signal }),
  });
};

/**
 * Who the review calls run as: an invite link is its own identity (no session
 * is sent); otherwise the buyer session when there is one. A seller session is
 * never used — the API treats sellers as "open" reviewers.
 */
export const reviewAuth = (token: string | null | undefined, buyerSignedIn: boolean): AuthMode => (!token && buyerSignedIn ? 'buyer' : 'none');

/** `POST /api/reviews` → `{ reviewId }`. Every review starts pending; it is public after the team approves it. */
export const useSubmitReview = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ body, auth }: { body: ReviewBody; auth: AuthMode }) => api.post<{ reviewId: string }>('/api/reviews', { auth, body }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: reviewKeys.eligibility }),
  });
};

/** One photo (`POST /api/reviews/upload-image`, multipart `file` + `token` on the invite path) → the media row to send in `mediaIds`. */
export const uploadReviewPhoto = async (file: { uri: string; name: string; mimeType: string }, target: { token?: string | null; auth: AuthMode }): Promise<UploadedReviewImage> =>
  (
    await api.upload<{ media: UploadedReviewImage }>('/api/reviews/upload-image', formDataOf({ token: target.token ?? undefined }, { file: { uri: file.uri, name: file.name, type: file.mimeType } }), {
      auth: target.auth,
    })
  ).media;

/** `POST /api/reviews/video-session` → the Bunny TUS session (+ the `mediaId` to send on submit). */
export const createReviewVideoSession = async (target: { token?: string | null; auth: AuthMode }): Promise<BunnyUploadSession> =>
  (await api.post<{ session: BunnyUploadSession }>('/api/reviews/video-session', { auth: target.auth, body: target.token ? { token: target.token } : {} })).session;

/** `POST /api/reviews/video-complete` — tells the API the bytes are at Bunny. Must run BEFORE the submit on the invite path. */
export const completeReviewVideo = (mediaId: string, target: { token?: string | null; auth: AuthMode }): Promise<unknown> =>
  api.post('/api/reviews/video-complete', { auth: target.auth, body: { mediaId, ...(target.token ? { token: target.token } : {}) } });

/**
 * Sends the video straight to Bunny Stream over TUS (the same contract as
 * listing videos; no StoneMarket token goes to Bunny). One short clip, sent
 * while the form is open — no queue, no resume across restarts. Returns "stop".
 */
export const startReviewVideoUpload = (
  file: { uri: string; name: string; mimeType: string; bytes?: number | null },
  session: BunnyUploadSession,
  handlers: { onProgress: (percent: number) => void; onSuccess: () => void; onError: () => void },
): (() => void) => {
  const upload = new tus.Upload({ uri: file.uri } as unknown as Blob, {
    endpoint: session.tusEndpoint,
    retryDelays: TUS_RETRY_DELAYS,
    chunkSize: 8 * 1024 * 1024,
    headers: tusHeaders(session),
    metadata: { filetype: file.mimeType, title: file.name },
    uploadSize: typeof file.bytes === 'number' && file.bytes > 0 ? file.bytes : undefined,
    storeFingerprintForResuming: false,
    onProgress: (sent, total) => handlers.onProgress(total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0),
    onError: () => handlers.onError(),
    onSuccess: () => handlers.onSuccess(),
  });
  upload.start();
  return () => void upload.abort().catch(() => undefined);
};
