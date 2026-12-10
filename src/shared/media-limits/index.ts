/* eslint-disable */
// @generated — synced from the web repo (pakages/media-limits/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Video upload limits — THE one place per vertical. Stone keeps the values it
 * has always had; machinery gets a longer, larger allowance because a walk-
 * around of a running bridge saw is a very different clip from a slab pass.
 *
 * Client checks (duration from file metadata, byte size) run before TUS
 * starts; the API re-checks duration after Bunny's encode reports it.
 */

export const STONE_VIDEO_MAX_SECONDS = 120; // 2 minutes — full-slab pass + close-up
export const STONE_VIDEO_MAX_BYTES = 500 * 1024 * 1024; // 500 MB ≈ 2 min of 1080p/60

export const MACHINERY_VIDEO_MAX_SECONDS = 600; // 10 minutes
export const MACHINERY_VIDEO_MAX_BYTES = 1.5 * 1024 * 1024 * 1024; // 1.5 GB

// Import blocks: a block-face walk-around is short, but a quarry lot overview
// can run a few minutes. Own constants so they can diverge from machinery.
export const BLOCKS_VIDEO_MAX_SECONDS = 300; // 5 minutes
export const BLOCKS_VIDEO_MAX_BYTES = 1 * 1024 * 1024 * 1024; // 1 GB

// Furniture & decor: a piece is filmed like a slab — same allowance as stone.
// Services (fixers) portfolio / intro videos — short clips, the stone limits.
export const FIXERS_VIDEO_MAX_SECONDS = STONE_VIDEO_MAX_SECONDS;
export const FIXERS_VIDEO_MAX_BYTES = STONE_VIDEO_MAX_BYTES;

export const FURNITURE_VIDEO_MAX_SECONDS = STONE_VIDEO_MAX_SECONDS;
export const FURNITURE_VIDEO_MAX_BYTES = STONE_VIDEO_MAX_BYTES;

/** Tolerance for metadata rounding (a "10:00" phone clip may read 600.4s). */
export const VIDEO_DURATION_TOLERANCE_SECONDS = 0.9;

export const formatBytesGb = (bytes: number): string =>
  bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1).replace(/\.0$/, "")} GB` : `${Math.round(bytes / 1024 ** 2)} MB`;

export const formatSecondsMinutes = (s: number): string =>
  s % 60 === 0 ? `${s / 60} minute${s === 60 ? "" : "s"}` : `${s} seconds`;

/**
 * Pure pre-upload verdict for a machinery video. `null` = accepted, otherwise
 * the message to show the seller. Duration may be null when the browser could
 * not read the metadata — the server-side check still applies after encode.
 */
export const machineryVideoRejection = (durationSeconds: number | null, bytes: number): string | null => {
  if (bytes > MACHINERY_VIDEO_MAX_BYTES)
    return `Video is ${formatBytesGb(bytes)} — the limit is ${formatBytesGb(MACHINERY_VIDEO_MAX_BYTES)}. Export it at a lower resolution or trim it.`;
  if (durationSeconds != null && durationSeconds > MACHINERY_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS)
    return `Video is ${Math.round(durationSeconds / 60)} minutes — keep it under ${formatSecondsMinutes(MACHINERY_VIDEO_MAX_SECONDS)}.`;
  return null;
};

/** Server-side verdict on the encoded length reported by Bunny. */
export const machineryVideoTooLong = (lengthSeconds: number | null | undefined): boolean =>
  typeof lengthSeconds === "number" && lengthSeconds > MACHINERY_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS;

export const MACHINERY_VIDEO_TOO_LONG_REASON = `Video rejected — longer than ${formatSecondsMinutes(
  MACHINERY_VIDEO_MAX_SECONDS
)}. Trim it and upload again.`;

/** Import-blocks equivalents of the machinery checks. */
export const blocksVideoRejection = (durationSeconds: number | null, bytes: number): string | null => {
  if (bytes > BLOCKS_VIDEO_MAX_BYTES)
    return `Video is ${formatBytesGb(bytes)} — the limit is ${formatBytesGb(BLOCKS_VIDEO_MAX_BYTES)}. Export it at a lower resolution or trim it.`;
  if (durationSeconds != null && durationSeconds > BLOCKS_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS)
    return `Video is ${Math.round(durationSeconds / 60)} minutes — keep it under ${formatSecondsMinutes(BLOCKS_VIDEO_MAX_SECONDS)}.`;
  return null;
};
export const blocksVideoTooLong = (lengthSeconds: number | null | undefined): boolean =>
  typeof lengthSeconds === "number" && lengthSeconds > BLOCKS_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS;
export const BLOCKS_VIDEO_TOO_LONG_REASON = `Video rejected — longer than ${formatSecondsMinutes(
  BLOCKS_VIDEO_MAX_SECONDS
)}. Trim it and upload again.`;

export const furnitureVideoRejection = (durationSeconds: number | null, bytes: number): string | null => {
  if (bytes > FURNITURE_VIDEO_MAX_BYTES)
    return `Video is ${formatBytesGb(bytes)} — the limit is ${formatBytesGb(FURNITURE_VIDEO_MAX_BYTES)}. Export it at a lower resolution or trim it.`;
  if (durationSeconds != null && durationSeconds > FURNITURE_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS)
    return `Video is ${Math.round(durationSeconds / 60)} minutes — keep it under ${formatSecondsMinutes(FURNITURE_VIDEO_MAX_SECONDS)}.`;
  return null;
};
export const furnitureVideoTooLong = (lengthSeconds: number | null | undefined): boolean =>
  typeof lengthSeconds === "number" && lengthSeconds > FURNITURE_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS;
export const FURNITURE_VIDEO_TOO_LONG_REASON = `Video rejected — longer than ${formatSecondsMinutes(
  FURNITURE_VIDEO_MAX_SECONDS
)}. Trim it and upload again.`;

export const fixersVideoRejection = (durationSeconds: number | null, bytes: number): string | null => {
  if (bytes > FIXERS_VIDEO_MAX_BYTES)
    return `Video is ${formatBytesGb(bytes)} — the limit is ${formatBytesGb(FIXERS_VIDEO_MAX_BYTES)}. Export it at a lower resolution or trim it.`;
  if (durationSeconds != null && durationSeconds > FIXERS_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS)
    return `Video is ${Math.round(durationSeconds / 60)} minutes — keep it under ${formatSecondsMinutes(FIXERS_VIDEO_MAX_SECONDS)}.`;
  return null;
};
export const fixersVideoTooLong = (lengthSeconds: number | null | undefined): boolean =>
  typeof lengthSeconds === "number" && lengthSeconds > FIXERS_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS;
export const FIXERS_VIDEO_TOO_LONG_REASON = `Video rejected — longer than ${formatSecondsMinutes(FIXERS_VIDEO_MAX_SECONDS)}`;

// Supplies (tools, abrasives, chemicals, accessories): the video is optional —
// a product demo is short, so the stone allowance applies.
export const SUPPLIES_VIDEO_MAX_SECONDS = STONE_VIDEO_MAX_SECONDS;
export const SUPPLIES_VIDEO_MAX_BYTES = STONE_VIDEO_MAX_BYTES;
export const suppliesVideoRejection = (durationSeconds: number | null, bytes: number): string | null => {
  if (bytes > SUPPLIES_VIDEO_MAX_BYTES)
    return `Video is ${formatBytesGb(bytes)} — the limit is ${formatBytesGb(SUPPLIES_VIDEO_MAX_BYTES)}. Export it at a lower resolution or trim it.`;
  if (durationSeconds != null && durationSeconds > SUPPLIES_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS)
    return `Video is ${Math.round(durationSeconds / 60)} minutes — keep it under ${formatSecondsMinutes(SUPPLIES_VIDEO_MAX_SECONDS)}.`;
  return null;
};
export const suppliesVideoTooLong = (lengthSeconds: number | null | undefined): boolean =>
  typeof lengthSeconds === "number" && lengthSeconds > SUPPLIES_VIDEO_MAX_SECONDS + VIDEO_DURATION_TOLERANCE_SECONDS;
export const SUPPLIES_VIDEO_TOO_LONG_REASON = `Video rejected — longer than ${formatSecondsMinutes(
  SUPPLIES_VIDEO_MAX_SECONDS
)}. Trim it and upload again.`;
