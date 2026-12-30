/**
 * Video uploads — a module-level queue (zustand store + runner) so an upload
 * keeps going when the seller leaves the form, and can be picked up again
 * after the app was closed:
 *
 *   enqueueVideo({ target: 'stone', targetId: listingId, file })
 *   const job = useVideoUpload('stone', listingId)      // progress for a screen
 *   pauseUpload(id) · resumeUpload(id) · retryUpload(id) · cancelUpload(id)
 *
 * The file goes phone → Bunny Stream by TUS (resumable, keyed on the video
 * session); the API only issues the signed session and is told when the bytes
 * arrived. One upload at a time. Every state change goes through the pure
 * machine in `upload-machine.ts`.
 *
 * The app does not upload while it is closed or suspended by the system — it
 * resumes from the last byte when the seller opens it again (a session lasts
 * two hours).
 */
import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import * as tus from 'tus-js-client';
import { create } from 'zustand';

import { errorMessage } from '@/api';
import { queryClient } from '@/api/query-client';
import { logger } from '@/lib/logger';
import { privateKey } from '@/session';
import { showToast } from '@/ui';

import type { PickedVideo } from './pickers';
import { mediaTarget, type MediaTargetKey } from './targets';
import {
  TUS_RETRY_DELAYS,
  isActivePhase,
  isOpenPhase,
  newUploadJob,
  nextQueued,
  restoreJobs,
  serializeJobs,
  sessionExpired,
  transition,
  tusFingerprint,
  tusHeaders,
  type UploadEvent,
  type UploadJob,
} from './upload-machine';
import { readText, tusUrlStorage, writeText } from './upload-storage';

const JOBS_FILE = 'sm-video-uploads.json';

interface UploadStore {
  jobs: UploadJob[];
  restored: boolean;
}

export const useUploadStore = create<UploadStore>(() => ({ jobs: [], restored: false }));

const running = new Map<string, tus.Upload>();
let persistTimer: ReturnType<typeof setTimeout> | null = null;

const jobs = (): UploadJob[] => useUploadStore.getState().jobs;
const find = (id: string): UploadJob | undefined => jobs().find((j) => j.id === id);

const persistSoon = (): void => {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    writeText(JOBS_FILE, serializeJobs(jobs()));
  }, 1500);
};

/** Applies one event through the pure machine. Returns the new job (or the unchanged one). */
const dispatch = (id: string, event: UploadEvent): UploadJob | undefined => {
  const current = find(id);
  if (!current) return undefined;
  const next = transition(current, event);
  if (next === current) return current;
  useUploadStore.setState((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? next : j)) }));
  if (event.type !== 'progress' || next.progress !== current.progress) persistSoon();
  return next;
};

/** The item's cached data shows the new media row / status. */
const refreshOwner = (): void => {
  void queryClient.invalidateQueries({ queryKey: privateKey('seller') });
};

const stopTus = (id: string): void => {
  const upload = running.get(id);
  running.delete(id);
  if (upload) void upload.abort().catch(() => undefined);
};

const confirm = async (job: UploadJob): Promise<void> => {
  const target = mediaTarget(job.target);
  if (!target || !job.session) {
    dispatch(job.id, { type: 'fail', message: 'This upload can no longer be finished. Remove the video and upload it again.' });
    return;
  }
  try {
    await target.completeVideo(job.targetId, job.session);
    await tusUrlStorage.removeFingerprint(tusFingerprint(job.session, job));
    dispatch(job.id, { type: 'confirmed' });
    refreshOwner();
  } catch (e) {
    dispatch(job.id, { type: 'fail', message: errorMessage(e, 'The video was sent, but we could not confirm it. Tap Retry.') });
  }
};

const runOne = async (queued: UploadJob): Promise<void> => {
  const target = mediaTarget(queued.target);
  if (!target) {
    dispatch(queued.id, { type: 'start' });
    dispatch(queued.id, { type: 'fail', message: 'This upload can no longer be finished.' });
    return;
  }
  let job = dispatch(queued.id, { type: 'start' });
  if (!job) return;
  if (job.phase === 'confirming') {
    await confirm(job);
    return;
  }

  // A session is reused while it is valid (that is what makes the upload resumable).
  let session = job.session;
  if (sessionExpired(session, Date.now())) {
    try {
      session = await target.createVideoSession(job.targetId);
    } catch (e) {
      dispatch(job.id, { type: 'fail', message: errorMessage(e, 'Could not start the upload.') });
      return;
    }
  }
  job = dispatch(job.id, { type: 'session', session: session! });
  if (!job || job.phase !== 'uploading' || !job.session) return; // paused or cancelled meanwhile
  const active = job;
  const activeSession = job.session;
  refreshOwner(); // the "uploading" media row now exists on the server

  await new Promise<void>((resolve) => {
    const upload = new tus.Upload({ uri: active.uri } as unknown as Blob, {
      endpoint: activeSession.tusEndpoint,
      retryDelays: TUS_RETRY_DELAYS,
      chunkSize: 8 * 1024 * 1024, // bounded memory on a phone; each chunk is resumable
      headers: tusHeaders(activeSession),
      metadata: { filetype: active.mimeType, title: active.fileName },
      uploadSize: active.bytes > 0 ? active.bytes : undefined,
      fingerprint: async () => tusFingerprint(activeSession, active),
      urlStorage: tusUrlStorage,
      storeFingerprintForResuming: true,
      removeFingerprintOnSuccess: true,
      onProgress: (sent, total) => {
        dispatch(active.id, { type: 'progress', sent, total });
      },
      onError: (error) => {
        running.delete(active.id);
        logger.debug('video upload failed', { error: String(error) });
        const current = find(active.id);
        // A pause / cancel aborts the request — that is not a failure.
        if (current?.phase === 'uploading') {
          void NetInfo.fetch().then((net) => {
            if (net.isConnected === false) dispatch(active.id, { type: 'pause', byUser: false });
            else dispatch(active.id, { type: 'fail', message: 'The upload stopped. Check your connection and tap Retry — it continues from where it stopped.' });
            resolve();
          });
        } else resolve();
      },
      onSuccess: () => {
        running.delete(active.id);
        const delivered = dispatch(active.id, { type: 'delivered' });
        if (delivered?.phase === 'confirming') void confirm(delivered).then(resolve);
        else resolve();
      },
    });
    running.set(active.id, upload);
    upload
      .findPreviousUploads()
      .then((previous) => {
        if (previous[0]) upload.resumeFromPreviousUpload(previous[0]);
      })
      .catch(() => undefined)
      .finally(() => {
        if (find(active.id)?.phase === 'uploading') upload.start();
        else {
          running.delete(active.id);
          resolve();
        }
      });
  });
};

let pumping = false;
const pump = async (): Promise<void> => {
  if (pumping) return;
  pumping = true;
  try {
    for (;;) {
      const next = nextQueued(jobs());
      if (!next) break;
      await runOne(next);
    }
  } finally {
    pumping = false;
  }
};

/* ───────────────────────── public API ───────────────────────── */

export interface EnqueueVideo {
  target: MediaTargetKey;
  targetId: string;
  file: PickedVideo;
}

/** Queues a video that already passed `videoRejection`. Returns the job id. */
export const enqueueVideo = ({ target, targetId, file }: EnqueueVideo): string => {
  const id = `up-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const job = newUploadJob({ id, target, targetId, uri: file.uri, fileName: file.name, mimeType: file.mimeType, bytes: file.bytes ?? 0 }, Date.now());
  // One video per item: a new pick replaces whatever was still open for it.
  for (const old of jobs().filter((j) => j.target === target && j.targetId === targetId && isOpenPhase(j.phase))) cancelUpload(old.id);
  useUploadStore.setState((s) => ({ jobs: [...s.jobs, job] }));
  persistSoon();
  void pump();
  return id;
};

export const pauseUpload = (id: string): void => {
  dispatch(id, { type: 'pause', byUser: true });
  stopTus(id);
};

export const resumeUpload = (id: string): void => {
  dispatch(id, { type: 'resume' });
  void pump();
};

export const retryUpload = (id: string): void => {
  dispatch(id, { type: 'retry' });
  void pump();
};

/** Stops the upload and forgets it. The half-made media row on the server is removed by the caller (delete media). */
export const cancelUpload = (id: string): void => {
  const job = find(id);
  dispatch(id, { type: 'cancel' });
  stopTus(id);
  if (job?.session) void tusUrlStorage.removeFingerprint(tusFingerprint(job.session, job));
  useUploadStore.setState((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) }));
  persistSoon();
};

/** Drops finished jobs of one item (the screen read their result). */
export const clearFinished = (target: string, targetId: string): void => {
  const before = jobs();
  const after = before.filter((j) => !(j.target === target && j.targetId === targetId && j.phase === 'done'));
  if (after.length !== before.length) useUploadStore.setState({ jobs: after });
};

/** The open (or just finished) upload of one item — what a media editor shows. */
export const useVideoUpload = (target: string, targetId: string | null | undefined): UploadJob | null =>
  useUploadStore((s) => (targetId == null ? null : (s.jobs.find((j) => j.target === target && j.targetId === targetId) ?? null)));

/** Any upload in flight (for a banner on the dashboard). */
export const useActiveUploads = (): UploadJob[] => useUploadStore((s) => s.jobs).filter((j) => j.phase !== 'done');

export const hasActiveUploads = (): boolean => jobs().some((j) => isActivePhase(j.phase));

let started = false;

/** Continue what the app (not the seller) paused: a lost connection, the app going to the background, a restart. */
const resumeInterrupted = (): void => {
  for (const job of jobs()) if (job.phase === 'paused' && !job.pausedByUser) dispatch(job.id, { type: 'resume' });
  void pump();
};

/**
 * Called once when the seller side opens: restores jobs from the last run and
 * resumes automatically when the app returns to the foreground or the network
 * comes back (only uploads the seller did not pause).
 */
export const startUploadRuntime = (): void => {
  if (started) return;
  started = true;

  void readText(JOBS_FILE).then((raw) => {
    const restored = restoreJobs(raw, Date.now());
    useUploadStore.setState((s) => ({ jobs: [...restored.filter((r) => !s.jobs.some((j) => j.id === r.id)), ...s.jobs], restored: true }));
    if (restored.some((j) => j.phase === 'paused')) showToast({ kind: 'info', message: 'Continuing your video upload from where it stopped.' });
    else if (restored.some((j) => j.phase === 'failed')) showToast({ kind: 'error', message: 'A video upload did not finish. Open the listing to upload it again.' });
    resumeInterrupted();
  });

  AppState.addEventListener('change', (status) => {
    if (status === 'active') resumeInterrupted();
    else writeText(JOBS_FILE, serializeJobs(jobs()));
  });
  NetInfo.addEventListener((net) => {
    if (net.isConnected && net.isInternetReachable !== false) resumeInterrupted();
  });
};
