/**
 * Pre-upload checks — pure (tested in media.test.ts). Numbers and the
 * per-section verdict wording come from `@shared/media-limits`; nothing is
 * retyped here. The API re-checks the encoded length after Bunny reports it.
 */
import {
  BLOCKS_VIDEO_MAX_BYTES,
  BLOCKS_VIDEO_MAX_SECONDS,
  FIXERS_VIDEO_MAX_BYTES,
  FIXERS_VIDEO_MAX_SECONDS,
  FURNITURE_VIDEO_MAX_BYTES,
  FURNITURE_VIDEO_MAX_SECONDS,
  MACHINERY_VIDEO_MAX_BYTES,
  MACHINERY_VIDEO_MAX_SECONDS,
  STONE_VIDEO_MAX_BYTES,
  STONE_VIDEO_MAX_SECONDS,
  SUPPLIES_VIDEO_MAX_BYTES,
  SUPPLIES_VIDEO_MAX_SECONDS,
  VIDEO_DURATION_TOLERANCE_SECONDS,
  blocksVideoRejection,
  fixersVideoRejection,
  formatBytesGb,
  formatSecondsMinutes,
  furnitureVideoRejection,
  machineryVideoRejection,
  suppliesVideoRejection,
} from '@shared/media-limits';

export type VideoKind = 'stone' | 'furniture' | 'machinery' | 'blocks' | 'supplies' | 'services';

export interface VideoRule {
  maxSeconds: number;
  maxBytes: number;
}

export const VIDEO_RULES: Record<VideoKind, VideoRule> = {
  stone: { maxSeconds: STONE_VIDEO_MAX_SECONDS, maxBytes: STONE_VIDEO_MAX_BYTES },
  furniture: { maxSeconds: FURNITURE_VIDEO_MAX_SECONDS, maxBytes: FURNITURE_VIDEO_MAX_BYTES },
  machinery: { maxSeconds: MACHINERY_VIDEO_MAX_SECONDS, maxBytes: MACHINERY_VIDEO_MAX_BYTES },
  blocks: { maxSeconds: BLOCKS_VIDEO_MAX_SECONDS, maxBytes: BLOCKS_VIDEO_MAX_BYTES },
  supplies: { maxSeconds: SUPPLIES_VIDEO_MAX_SECONDS, maxBytes: SUPPLIES_VIDEO_MAX_BYTES },
  services: { maxSeconds: FIXERS_VIDEO_MAX_SECONDS, maxBytes: FIXERS_VIDEO_MAX_BYTES },
};

/** What Bunny's TUS endpoint is given by the web client too (`MEDIA_LIMITS.videoMime`). */
export const VIDEO_MIME_TYPES = ['video/mp4', 'video/quicktime'] as const;
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** multer's limit on every photo route. */
export const IMAGE_MAX_BYTES = 25 * 1024 * 1024;

/** "Up to 2 minutes · 500 MB" — the hint under a video picker. */
export const videoLimitText = (kind: VideoKind): string =>
  `Up to ${formatSecondsMinutes(VIDEO_RULES[kind].maxSeconds)} · ${formatBytesGb(VIDEO_RULES[kind].maxBytes)}`;

const stoneVideoRejection = (durationSeconds: number | null, bytes: number): string | null => {
  if (bytes > STONE_VIDEO_MAX_BYTES)
    return `Video is ${formatBytesGb(bytes)} — the limit is ${formatBytesGb(STONE_VIDEO_MAX_BYTES)}. Export it at a lower resolution or trim it.`;
  if (durationSeconds != null && durationSeconds > STONE_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS)
    return `Video is ${Math.round(durationSeconds)} seconds — keep it under ${formatSecondsMinutes(STONE_VIDEO_MAX_SECONDS)}.`;
  return null;
};

const REJECTION: Record<VideoKind, (durationSeconds: number | null, bytes: number) => string | null> = {
  stone: stoneVideoRejection,
  furniture: furnitureVideoRejection,
  machinery: machineryVideoRejection,
  blocks: blocksVideoRejection,
  supplies: suppliesVideoRejection,
  services: fixersVideoRejection,
};

export interface PickedVideoInfo {
  /** Milliseconds, as expo-image-picker reports it (null when the phone could not read it). */
  durationMs?: number | null;
  bytes?: number | null;
  mimeType?: string | null;
  fileName?: string | null;
}

/** MIME type of a picked video; phones often leave it empty, so the file name decides then. */
export const videoMimeOf = (info: Pick<PickedVideoInfo, 'mimeType' | 'fileName'>): string | null => {
  const mime = (info.mimeType ?? '').toLowerCase();
  if (mime.startsWith('video/')) return mime;
  const ext = /\.([a-z0-9]+)$/i.exec(info.fileName ?? '')?.[1]?.toLowerCase();
  if (ext === 'mp4' || ext === 'm4v') return 'video/mp4';
  if (ext === 'mov') return 'video/quicktime';
  return ext ? `video/${ext}` : null;
};

/** `null` = the video may be uploaded; otherwise the sentence to show the seller. */
export const videoRejection = (kind: VideoKind, info: PickedVideoInfo): string | null => {
  const mime = videoMimeOf(info);
  if (mime && !(VIDEO_MIME_TYPES as readonly string[]).includes(mime)) return 'Only MP4 or MOV videos are supported.';
  const seconds = typeof info.durationMs === 'number' && info.durationMs > 0 ? info.durationMs / 1000 : null;
  const bytes = typeof info.bytes === 'number' && info.bytes > 0 ? info.bytes : 0;
  return REJECTION[kind](seconds, bytes);
};

export interface PickedImageInfo {
  bytes?: number | null;
  mimeType?: string | null;
  fileName?: string | null;
}

export const imageMimeOf = (info: Pick<PickedImageInfo, 'mimeType' | 'fileName'>): string | null => {
  const mime = (info.mimeType ?? '').toLowerCase();
  if (mime === 'image/jpg') return 'image/jpeg';
  if (mime.startsWith('image/')) return mime;
  const ext = /\.([a-z0-9]+)$/i.exec(info.fileName ?? '')?.[1]?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png' || ext === 'webp' || ext === 'heic' || ext === 'heif') return `image/${ext}`;
  return null;
};

/** `null` = fine. The API takes JPEG / PNG / WebP up to 25 MB and re-encodes to ≤ 2400 px itself. */
export const imageRejection = (info: PickedImageInfo): string | null => {
  const mime = imageMimeOf(info);
  if (mime && !(IMAGE_MIME_TYPES as readonly string[]).includes(mime)) return 'Only JPG, PNG or WebP photos are supported.';
  if (typeof info.bytes === 'number' && info.bytes > IMAGE_MAX_BYTES) return `Photo is ${formatBytesGb(info.bytes)} — the limit is ${formatBytesGb(IMAGE_MAX_BYTES)}.`;
  return null;
};

/** How many more photos fit ("6 per listing" on stone, 8 on machinery …). */
export const photoSlotsLeft = (max: number, existing: number, uploading = 0): number => Math.max(0, max - existing - uploading);

/** "12.4 MB" / "1.2 GB" for progress lines. */
export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(bytes >= 10 * 1024 ** 2 ? 0 : 1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};
