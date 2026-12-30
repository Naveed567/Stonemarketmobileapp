/**
 * The video upload state machine — pure (tested in media.test.ts). The runner
 * (`video-uploads.ts`) only executes what `transition` allows, so pause /
 * resume / retry / cancel behave the same whatever the network does.
 *
 *   queued → starting → uploading ⇄ paused → confirming → done
 *                 ↘        ↓                     ↓
 *                   failed (retry → queued)   failed (retry → confirming: the bytes are already at Bunny)
 *   any state but done → cancelled
 */
export interface BunnyUploadSession {
  videoGuid: string;
  libraryId: string;
  /** Unix seconds; the signature is valid for two hours. */
  expirationTime: number;
  signature: string;
  tusEndpoint: string;
  /** The media row the API created with `processingStatus: "uploading"`. */
  mediaId: string;
}

export type UploadPhase = 'queued' | 'starting' | 'uploading' | 'paused' | 'confirming' | 'done' | 'failed' | 'cancelled';

export interface UploadJob {
  id: string;
  /** Which API routes own this video — a key of VIDEO_TARGETS ("stone", "machinery", "services-item" …). */
  target: string;
  /** The listing / item the video belongs to ("" for the provider intro video). */
  targetId: string;
  uri: string;
  fileName: string;
  mimeType: string;
  bytes: number;
  phase: UploadPhase;
  /** 0–100. */
  progress: number;
  bytesSent: number;
  error: string | null;
  session: BunnyUploadSession | null;
  /** The file reached Bunny; only the API confirmation is outstanding. */
  bytesDelivered: boolean;
  createdAt: number;
  /** The seller paused it (as opposed to the app losing the network). */
  pausedByUser: boolean;
}

export type UploadEvent =
  | { type: 'start' }
  | { type: 'session'; session: BunnyUploadSession }
  | { type: 'progress'; sent: number; total: number }
  | { type: 'pause'; byUser: boolean }
  | { type: 'resume' }
  | { type: 'delivered' }
  | { type: 'confirmed' }
  | { type: 'fail'; message: string }
  | { type: 'retry' }
  | { type: 'cancel' };

export const newUploadJob = (init: Pick<UploadJob, 'id' | 'target' | 'targetId' | 'uri' | 'fileName' | 'mimeType' | 'bytes'>, now: number): UploadJob => ({
  ...init,
  phase: 'queued',
  progress: 0,
  bytesSent: 0,
  error: null,
  session: null,
  bytesDelivered: false,
  createdAt: now,
  pausedByUser: false,
});

const percent = (sent: number, total: number): number => (total > 0 ? Math.max(0, Math.min(100, Math.round((sent / total) * 100))) : 0);

/** The next state. An event that makes no sense in the current phase returns the job unchanged (same reference). */
export const transition = (job: UploadJob, event: UploadEvent): UploadJob => {
  if (job.phase === 'done' || job.phase === 'cancelled') return job;
  switch (event.type) {
    case 'cancel':
      return { ...job, phase: 'cancelled', error: null };
    case 'start':
      return job.phase === 'queued' ? { ...job, phase: job.bytesDelivered ? 'confirming' : 'starting', error: null } : job;
    case 'session':
      return job.phase === 'starting' ? { ...job, phase: 'uploading', session: event.session } : job;
    case 'progress':
      if (job.phase !== 'uploading') return job;
      // tus reports the resumed offset first — never move the bar backwards.
      return { ...job, bytesSent: Math.max(job.bytesSent, event.sent), progress: Math.max(job.progress, percent(event.sent, event.total || job.bytes)) };
    case 'pause':
      return job.phase === 'uploading' || job.phase === 'starting' || job.phase === 'queued' ? { ...job, phase: 'paused', pausedByUser: event.byUser } : job;
    case 'resume':
      return job.phase === 'paused' ? { ...job, phase: 'queued', pausedByUser: false } : job;
    case 'delivered':
      return job.phase === 'uploading' ? { ...job, phase: 'confirming', bytesDelivered: true, progress: 100, bytesSent: job.bytes || job.bytesSent } : job;
    case 'confirmed':
      return job.phase === 'confirming' ? { ...job, phase: 'done', progress: 100, error: null } : job;
    case 'fail':
      return job.phase === 'starting' || job.phase === 'uploading' || job.phase === 'confirming' ? { ...job, phase: 'failed', error: event.message } : job;
    case 'retry':
      return job.phase === 'failed' ? { ...job, phase: 'queued', error: null } : job;
    default:
      return job;
  }
};

export const isActivePhase = (phase: UploadPhase): boolean => phase === 'queued' || phase === 'starting' || phase === 'uploading' || phase === 'confirming';
/** Still on screen: everything but the finished and the cancelled. */
export const isOpenPhase = (phase: UploadPhase): boolean => phase !== 'done' && phase !== 'cancelled';

/** One upload at a time (parallel uploads split a phone's upstream and all finish later): the oldest queued job. */
export const nextQueued = (jobs: readonly UploadJob[]): UploadJob | null => {
  if (jobs.some((j) => j.phase === 'starting' || j.phase === 'uploading' || j.phase === 'confirming')) return null;
  return [...jobs].filter((j) => j.phase === 'queued').sort((a, b) => a.createdAt - b.createdAt)[0] ?? null;
};

/** A minute of margin: a session that is about to expire is not worth resuming. */
export const sessionExpired = (session: Pick<BunnyUploadSession, 'expirationTime'> | null, nowMs: number): boolean =>
  !session || session.expirationTime * 1000 - nowMs < 60_000;

/**
 * TUS resume key. Keyed on the VIDEO SESSION (as the web's
 * `pakages/media-client/upload-video.ts`): keyed on the file alone, a second
 * upload of the same clip would "resume" an earlier finished upload and send
 * nothing to the new video.
 */
export const tusFingerprint = (session: Pick<BunnyUploadSession, 'videoGuid'>, file: { fileName: string; bytes: number }): string =>
  `sm-bunny-${session.videoGuid}-${file.fileName}-${file.bytes}`;

/** Headers Bunny's TUS endpoint wants. No StoneMarket token ever goes to Bunny. */
export const tusHeaders = (session: BunnyUploadSession): Record<string, string> => ({
  AuthorizationSignature: session.signature,
  AuthorizationExpire: String(session.expirationTime),
  VideoId: session.videoGuid,
  LibraryId: String(session.libraryId),
});

/** The web client's schedule: survives an airplane-mode toggle mid-upload. */
export const TUS_RETRY_DELAYS = [0, 1000, 3000, 5000, 10000, 20000];

/* ───────────── persistence (uploads survive leaving the screen and an app restart) ───────────── */

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export const serializeJobs = (jobs: readonly UploadJob[]): string => JSON.stringify({ v: 1, jobs: jobs.filter((j) => isOpenPhase(j.phase)) });

/**
 * Reads stored jobs after a restart. Whatever was running is now `paused`
 * (nothing is uploading in a fresh process) unless its session ran out — then
 * it is `failed` with a sentence that tells the seller what to do.
 */
export const restoreJobs = (raw: string | null | undefined, nowMs: number): UploadJob[] => {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  const list = isRecord(data) && Array.isArray(data.jobs) ? data.jobs : [];
  const out: UploadJob[] = [];
  for (const item of list) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.uri !== 'string' || typeof item.target !== 'string') continue;
    const job = item as unknown as UploadJob;
    if (!isOpenPhase(job.phase)) continue;
    if (job.phase === 'failed') out.push(job);
    else if (job.bytesDelivered) out.push({ ...job, phase: 'queued' });
    else if (job.session && sessionExpired(job.session, nowMs))
      out.push({ ...job, phase: 'failed', error: 'This upload was interrupted for too long. Remove the video and upload it again.' });
    else out.push({ ...job, phase: 'paused', pausedByUser: false });
  }
  return out;
};

/** Short status line under the progress bar. */
export const uploadStatusText = (job: Pick<UploadJob, 'phase' | 'progress' | 'error' | 'pausedByUser'>): string => {
  switch (job.phase) {
    case 'queued':
      return 'Waiting to upload…';
    case 'starting':
      return 'Starting upload…';
    case 'uploading':
      return `Uploading… ${job.progress}%`;
    case 'paused':
      return job.pausedByUser ? `Paused at ${job.progress}%` : `Waiting for a connection — ${job.progress}% sent`;
    case 'confirming':
      return 'Finishing…';
    case 'done':
      return 'Uploaded — processing the video';
    case 'failed':
      return job.error || 'Upload failed';
    case 'cancelled':
      return 'Cancelled';
  }
};
