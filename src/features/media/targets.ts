/**
 * Where each section's media goes. ONE table: the routes for a photo, a video
 * session, the "upload finished" call and a delete — so the upload runner can
 * pick a video up again after the app was closed (functions cannot be stored,
 * the target key can).
 *
 * Routes checked against the routers in the web repo (`apps/api/src/modules/*`):
 * stone confirms a video with `{ videoGuid }`, every other section with
 * `{ mediaId }` — both are sent, each controller reads its own.
 */
import { api } from '@/api';
import { BLOCK_LIMITS } from '@shared/blocks-schema';
import { FIXER_LIMITS } from '@shared/fixers-schema';
import { FURNITURE_LIMITS } from '@shared/furniture-schema';
import { MEDIA_LIMITS } from '@shared/listing-schema';
import { MACHINERY_LIMITS } from '@shared/machinery-schema';
import { SUPPLY_LIMITS } from '@shared/supplies-schema';

import { uploadImageFile, type LocalFile, type UploadProgressHandler } from './image-upload';
import type { VideoKind } from './limits';
import type { BunnyUploadSession } from './upload-machine';

export type MediaTargetKey = 'stone' | 'furniture' | 'machinery' | 'blocks' | 'supplies' | 'services-item' | 'services-intro';

export interface MediaTarget {
  key: MediaTargetKey;
  /** Which video limits apply (`@shared/media-limits`). */
  videoKind: VideoKind;
  maxPhotos: number;
  maxVideos: number;
  /** Uploads one photo and attaches it to the item. */
  uploadImage: (id: string, file: LocalFile, onProgress?: UploadProgressHandler, signal?: AbortSignal) => Promise<void>;
  createVideoSession: (id: string) => Promise<BunnyUploadSession>;
  completeVideo: (id: string, session: BunnyUploadSession) => Promise<void>;
  removeMedia: (id: string, mediaId: string) => Promise<void>;
  /** Only stone lets the seller choose the cover; elsewhere the first photo is the cover. */
  setCover?: (id: string, mediaId: string) => Promise<void>;
}

const sessionOf = async (path: string, body?: unknown): Promise<BunnyUploadSession> =>
  (await api.post<{ session: BunnyUploadSession }>(path, { body: body ?? {}, auth: 'seller' })).session;

const completeBody = (session: BunnyUploadSession) => ({ videoGuid: session.videoGuid, mediaId: session.mediaId });

/** A section whose routes are `/api/<base>/:id/{upload-image,video-session,video-complete,media/:mediaId}`. */
const sectionTarget = (key: MediaTargetKey, base: string, videoKind: VideoKind, limits: { maxPhotos: number; maxVideos: number }): MediaTarget => ({
  key,
  videoKind,
  maxPhotos: limits.maxPhotos,
  maxVideos: limits.maxVideos,
  uploadImage: async (id, file, onProgress, signal) => {
    await uploadImageFile(`/api/${base}/${id}/upload-image`, file, { onProgress, signal });
  },
  createVideoSession: (id) => sessionOf(`/api/${base}/${id}/video-session`),
  completeVideo: async (id, session) => {
    await api.post(`/api/${base}/${id}/video-complete`, { body: completeBody(session), auth: 'seller' });
  },
  removeMedia: async (id, mediaId) => {
    await api.delete(`/api/${base}/${id}/media/${mediaId}`, { auth: 'seller' });
  },
});

export const MEDIA_TARGETS: Record<MediaTargetKey, MediaTarget> = {
  // Stone: the photo is stored first, then attached to the listing (two calls).
  stone: {
    key: 'stone',
    videoKind: 'stone',
    maxPhotos: MEDIA_LIMITS.maxPhotos,
    maxVideos: MEDIA_LIMITS.maxVideos,
    uploadImage: async (id, file, onProgress, signal) => {
      const stored = await uploadImageFile<{ url: string; fileId: string }>('/api/media/upload-image', file, { onProgress, signal });
      await api.post(`/api/media/listings/${id}`, { body: { type: 'image', url: stored.url, fileId: stored.fileId }, auth: 'seller' });
    },
    createVideoSession: (id) => sessionOf('/api/media/video-upload-session', { listingId: id }),
    completeVideo: async (id, session) => {
      await api.post(`/api/media/listings/${id}/video-complete`, { body: completeBody(session), auth: 'seller' });
    },
    removeMedia: async (id, mediaId) => {
      await api.delete(`/api/media/listings/${id}/${mediaId}`, { auth: 'seller' });
    },
    setCover: async (id, mediaId) => {
      await api.post(`/api/media/listings/${id}/${mediaId}/cover`, { auth: 'seller' });
    },
  },
  furniture: sectionTarget('furniture', 'furniture', 'furniture', FURNITURE_LIMITS),
  machinery: sectionTarget('machinery', 'machinery', 'machinery', MACHINERY_LIMITS),
  blocks: sectionTarget('blocks', 'blocks', 'blocks', BLOCK_LIMITS),
  supplies: sectionTarget('supplies', 'supplies', 'supplies', SUPPLY_LIMITS),
  // Services portfolio item: `/api/fixers/me/items/:id/…`; the confirmation and the delete are shared `/me/…` routes.
  'services-item': {
    key: 'services-item',
    videoKind: 'services',
    maxPhotos: FIXER_LIMITS.maxItemPhotos,
    maxVideos: FIXER_LIMITS.maxItemVideos,
    uploadImage: async (id, file, onProgress, signal) => {
      await uploadImageFile(`/api/fixers/me/items/${id}/upload-image`, file, { onProgress, signal });
    },
    createVideoSession: (id) => sessionOf(`/api/fixers/me/items/${id}/video-session`),
    completeVideo: async (_id, session) => {
      await api.post('/api/fixers/me/video-complete', { body: completeBody(session), auth: 'seller' });
    },
    removeMedia: async (_id, mediaId) => {
      await api.delete(`/api/fixers/me/media/${mediaId}`, { auth: 'seller' });
    },
  },
  // Provider profile: one photo (`/me/photo` replaces it) and one intro video.
  'services-intro': {
    key: 'services-intro',
    videoKind: 'services',
    maxPhotos: 1,
    maxVideos: 1,
    uploadImage: async (_id, file, onProgress, signal) => {
      await uploadImageFile('/api/fixers/me/photo', file, { onProgress, signal });
    },
    createVideoSession: () => sessionOf('/api/fixers/me/intro-video-session'),
    completeVideo: async (_id, session) => {
      await api.post('/api/fixers/me/video-complete', { body: completeBody(session), auth: 'seller' });
    },
    removeMedia: async (_id, mediaId) => {
      await api.delete(`/api/fixers/me/media/${mediaId}`, { auth: 'seller' });
    },
  },
};

export const mediaTarget = (key: string): MediaTarget | null => (MEDIA_TARGETS as Record<string, MediaTarget | undefined>)[key] ?? null;
