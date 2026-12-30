import { BLOCKS_VIDEO_MAX_BYTES, MACHINERY_VIDEO_MAX_SECONDS, STONE_VIDEO_MAX_BYTES, STONE_VIDEO_MAX_SECONDS } from '@shared/media-limits';

import { IMAGE_MAX_BYTES, VIDEO_RULES, formatBytes, imageMimeOf, imageRejection, photoSlotsLeft, videoLimitText, videoMimeOf, videoRejection } from './limits';
import { coverUrlOf, hasUsableVideo, mediaIsSettling, photosOf, videoOf, type SellerMediaRow } from './types';
import {
  isActivePhase,
  newUploadJob,
  nextQueued,
  restoreJobs,
  serializeJobs,
  sessionExpired,
  transition,
  tusFingerprint,
  tusHeaders,
  uploadStatusText,
  type BunnyUploadSession,
  type UploadEvent,
  type UploadJob,
} from './upload-machine';

const NOW = 1_800_000_000_000;
const session = (over: Partial<BunnyUploadSession> = {}): BunnyUploadSession => ({
  videoGuid: 'guid-1',
  libraryId: '42',
  expirationTime: NOW / 1000 + 7200,
  signature: 'sig',
  tusEndpoint: 'https://video.bunnycdn.com/tusupload',
  mediaId: 'media-1',
  ...over,
});
const job = (over: Partial<UploadJob> = {}): UploadJob => ({
  ...newUploadJob({ id: 'j1', target: 'stone', targetId: 'listing-1', uri: 'file:///clip.mp4', fileName: 'clip.mp4', mimeType: 'video/mp4', bytes: 1000 }, NOW),
  ...over,
});
const run = (start: UploadJob, events: UploadEvent[]): UploadJob => events.reduce(transition, start);

describe('video limits (numbers come from @shared/media-limits)', () => {
  it('has a rule per section', () => {
    expect(VIDEO_RULES.stone).toEqual({ maxSeconds: STONE_VIDEO_MAX_SECONDS, maxBytes: STONE_VIDEO_MAX_BYTES });
    expect(VIDEO_RULES.machinery.maxSeconds).toBe(MACHINERY_VIDEO_MAX_SECONDS);
    expect(VIDEO_RULES.blocks.maxBytes).toBe(BLOCKS_VIDEO_MAX_BYTES);
    expect(videoLimitText('stone')).toBe('Up to 2 minutes · 500 MB');
    expect(videoLimitText('machinery')).toBe('Up to 10 minutes · 1.5 GB');
    expect(videoLimitText('blocks')).toBe('Up to 5 minutes · 1 GB');
  });

  it('accepts a clip inside the limits, with the 0.9 s tolerance', () => {
    expect(videoRejection('stone', { durationMs: 120_000, bytes: 100 * 1024 * 1024, mimeType: 'video/mp4' })).toBeNull();
    expect(videoRejection('stone', { durationMs: 120_800, bytes: 1 })).toBeNull();
    expect(videoRejection('machinery', { durationMs: 600_000, bytes: 1024 ** 3 })).toBeNull();
    expect(videoRejection('blocks', { durationMs: 300_000, bytes: 1024 ** 3 })).toBeNull();
  });

  it('refuses a clip that is too long or too large for its section', () => {
    expect(videoRejection('stone', { durationMs: 121_000, bytes: 1 })).toMatch(/keep it under 2 minutes/);
    expect(videoRejection('stone', { durationMs: 60_000, bytes: STONE_VIDEO_MAX_BYTES + 1 })).toMatch(/limit is 500 MB/);
    expect(videoRejection('machinery', { durationMs: 601_000, bytes: 1 })).toMatch(/10 minutes/);
    expect(videoRejection('blocks', { durationMs: 10_000, bytes: BLOCKS_VIDEO_MAX_BYTES + 1 })).toMatch(/limit is 1 GB/);
    // the same 4-minute clip: fine for blocks and machinery, too long for stone / furniture / supplies / services
    for (const kind of ['stone', 'furniture', 'supplies', 'services'] as const) expect(videoRejection(kind, { durationMs: 240_000, bytes: 1 })).not.toBeNull();
    for (const kind of ['machinery', 'blocks'] as const) expect(videoRejection(kind, { durationMs: 240_000, bytes: 1 })).toBeNull();
  });

  it('does not refuse on a duration the phone could not read (the server checks after encoding)', () => {
    expect(videoRejection('stone', { durationMs: null, bytes: 1000 })).toBeNull();
    expect(videoRejection('stone', { durationMs: 0, bytes: null })).toBeNull();
  });

  it('takes MP4 / MOV only', () => {
    expect(videoRejection('stone', { durationMs: 1000, bytes: 1, mimeType: 'video/x-matroska' })).toMatch(/MP4 or MOV/);
    expect(videoRejection('stone', { durationMs: 1000, bytes: 1, fileName: 'clip.MOV' })).toBeNull();
    expect(videoMimeOf({ fileName: 'a.mov' })).toBe('video/quicktime');
    expect(videoMimeOf({ mimeType: 'video/mp4', fileName: 'a.bin' })).toBe('video/mp4');
    expect(videoMimeOf({})).toBeNull();
  });
});

describe('photo checks', () => {
  it('takes JPEG / PNG / WebP up to 25 MB', () => {
    expect(imageRejection({ mimeType: 'image/jpeg', bytes: 2_000_000 })).toBeNull();
    expect(imageRejection({ mimeType: 'image/jpg' })).toBeNull();
    expect(imageRejection({ fileName: 'IMG_1.HEIC' })).toMatch(/JPG, PNG or WebP/);
    expect(imageRejection({ mimeType: 'image/png', bytes: IMAGE_MAX_BYTES + 1 })).toMatch(/limit is 25 MB/);
    expect(imageMimeOf({ fileName: 'photo.JPG' })).toBe('image/jpeg');
  });

  it('counts free slots', () => {
    expect(photoSlotsLeft(6, 2)).toBe(4);
    expect(photoSlotsLeft(6, 5, 1)).toBe(0);
    expect(photoSlotsLeft(6, 9)).toBe(0);
  });

  it('formats sizes', () => {
    expect(formatBytes(0)).toBe('0 MB');
    expect(formatBytes(500 * 1024)).toBe('500 KB');
    expect(formatBytes(12.4 * 1024 * 1024)).toBe('12 MB');
    expect(formatBytes(1.5 * 1024 ** 3)).toBe('1.5 GB');
  });
});

describe('upload state machine', () => {
  it('runs the happy path', () => {
    const done = run(job(), [
      { type: 'start' },
      { type: 'session', session: session() },
      { type: 'progress', sent: 500, total: 1000 },
      { type: 'delivered' },
      { type: 'confirmed' },
    ]);
    expect(done.phase).toBe('done');
    expect(done.progress).toBe(100);
    expect(done.bytesDelivered).toBe(true);
  });

  it('never moves the progress bar backwards (tus reports the resumed offset first)', () => {
    const j = run(job(), [{ type: 'start' }, { type: 'session', session: session() }, { type: 'progress', sent: 600, total: 1000 }, { type: 'progress', sent: 200, total: 1000 }]);
    expect(j.progress).toBe(60);
    expect(j.bytesSent).toBe(600);
  });

  it('pause → resume goes back to the queue and keeps the session (that is the resume)', () => {
    const paused = run(job(), [{ type: 'start' }, { type: 'session', session: session() }, { type: 'progress', sent: 400, total: 1000 }, { type: 'pause', byUser: true }]);
    expect(paused.phase).toBe('paused');
    expect(paused.pausedByUser).toBe(true);
    const again = transition(paused, { type: 'resume' });
    expect(again.phase).toBe('queued');
    expect(again.session?.videoGuid).toBe('guid-1');
    expect(again.progress).toBe(40);
  });

  it('a failure can be retried; after the bytes arrived a retry only confirms', () => {
    const failed = run(job(), [{ type: 'start' }, { type: 'session', session: session() }, { type: 'fail', message: 'network' }]);
    expect(failed.phase).toBe('failed');
    expect(failed.error).toBe('network');
    expect(transition(failed, { type: 'retry' }).phase).toBe('queued');

    const unconfirmed = run(job(), [{ type: 'start' }, { type: 'session', session: session() }, { type: 'delivered' }, { type: 'fail', message: 'confirm failed' }, { type: 'retry' }, { type: 'start' }]);
    expect(unconfirmed.phase).toBe('confirming');
  });

  it('ignores events that make no sense in the current phase', () => {
    const queued = job();
    expect(transition(queued, { type: 'confirmed' })).toBe(queued);
    expect(transition(queued, { type: 'progress', sent: 1, total: 2 })).toBe(queued);
    expect(transition(queued, { type: 'retry' })).toBe(queued);
    const done = job({ phase: 'done' });
    expect(transition(done, { type: 'cancel' })).toBe(done);
    expect(transition(done, { type: 'fail', message: 'x' })).toBe(done);
  });

  it('cancel works from every open phase', () => {
    for (const phase of ['queued', 'starting', 'uploading', 'paused', 'confirming', 'failed'] as const) expect(transition(job({ phase }), { type: 'cancel' }).phase).toBe('cancelled');
  });

  it('uploads one at a time, oldest first', () => {
    const a = job({ id: 'a', createdAt: 2 });
    const b = job({ id: 'b', createdAt: 1 });
    expect(nextQueued([a, b])?.id).toBe('b');
    expect(nextQueued([a, job({ id: 'c', phase: 'uploading' })])).toBeNull();
    expect(nextQueued([job({ phase: 'paused' }), job({ phase: 'failed' })])).toBeNull();
    expect(isActivePhase('paused')).toBe(false);
    expect(isActivePhase('confirming')).toBe(true);
  });

  it('keys the TUS resume on the video session, never on the file alone', () => {
    const file = { fileName: 'clip.mp4', bytes: 1000 };
    expect(tusFingerprint(session({ videoGuid: 'g1' }), file)).not.toBe(tusFingerprint(session({ videoGuid: 'g2' }), file));
    expect(tusFingerprint(session(), file)).toContain('guid-1');
  });

  it('sends Bunny the signed session headers and nothing else', () => {
    expect(tusHeaders(session())).toEqual({ AuthorizationSignature: 'sig', AuthorizationExpire: String(NOW / 1000 + 7200), VideoId: 'guid-1', LibraryId: '42' });
  });

  it('knows when a session is no longer worth resuming', () => {
    expect(sessionExpired(null, NOW)).toBe(true);
    expect(sessionExpired(session(), NOW)).toBe(false);
    expect(sessionExpired(session({ expirationTime: NOW / 1000 + 30 }), NOW)).toBe(true);
  });

  it('says what is happening', () => {
    expect(uploadStatusText({ phase: 'uploading', progress: 42, error: null, pausedByUser: false })).toBe('Uploading… 42%');
    expect(uploadStatusText({ phase: 'paused', progress: 42, error: null, pausedByUser: true })).toBe('Paused at 42%');
    expect(uploadStatusText({ phase: 'paused', progress: 42, error: null, pausedByUser: false })).toMatch(/Waiting for a connection/);
    expect(uploadStatusText({ phase: 'failed', progress: 0, error: 'Boom', pausedByUser: false })).toBe('Boom');
  });
});

describe('uploads survive a restart', () => {
  it('stores only open jobs', () => {
    const raw = serializeJobs([job({ id: 'a' }), job({ id: 'b', phase: 'done' }), job({ id: 'c', phase: 'cancelled' })]);
    expect(JSON.parse(raw).jobs.map((j: UploadJob) => j.id)).toEqual(['a']);
  });

  it('restores a running upload as paused (resumable), an expired one as failed, a delivered one for confirmation', () => {
    const raw = serializeJobs([
      job({ id: 'running', phase: 'uploading', session: session(), progress: 30 }),
      job({ id: 'expired', phase: 'uploading', session: session({ expirationTime: NOW / 1000 - 10 }) }),
      job({ id: 'delivered', phase: 'confirming', session: session(), bytesDelivered: true }),
      job({ id: 'failed', phase: 'failed', error: 'x' }),
      job({ id: 'fresh', phase: 'queued' }),
    ]);
    const restored = Object.fromEntries(restoreJobs(raw, NOW).map((j) => [j.id, j]));
    expect(restored.running?.phase).toBe('paused');
    expect(restored.running?.pausedByUser).toBe(false);
    expect(restored.running?.progress).toBe(30);
    expect(restored.expired?.phase).toBe('failed');
    expect(restored.expired?.error).toMatch(/upload it again/);
    expect(restored.delivered?.phase).toBe('queued');
    expect(restored.failed?.phase).toBe('failed');
    expect(restored.fresh?.phase).toBe('paused');
  });

  it('survives junk', () => {
    expect(restoreJobs(null, NOW)).toEqual([]);
    expect(restoreJobs('not json', NOW)).toEqual([]);
    expect(restoreJobs('{"jobs":[{"id":1},null,"x"]}', NOW)).toEqual([]);
  });
});

describe('media rows', () => {
  const rows: SellerMediaRow[] = [
    { id: 'v-failed', type: 'video', url: 'v0', processingStatus: 'failed', sortOrder: 0 },
    { id: 'p2', type: 'image', url: 'p2', sortOrder: 2 },
    { id: 'p1', type: 'image', url: 'p1', sortOrder: 1 },
    { id: 'cover', type: 'image', url: 'cover', sortOrder: 5, isCover: true },
    { id: 'auto', type: 'image', url: 'auto', sortOrder: 0, autoGenerated: true },
    { id: 'v', type: 'video', url: 'v', processingStatus: 'processing', sortOrder: 6, thumbnailUrl: 'thumb' },
  ];

  it('orders photos cover first and leaves auto-generated frames out', () => {
    expect(photosOf(rows).map((p) => p.id)).toEqual(['cover', 'p1', 'p2']);
    expect(coverUrlOf(rows)).toBe('cover');
    expect(coverUrlOf([rows[5]!])).toBe('thumb');
    expect(coverUrlOf([])).toBeNull();
  });

  it('prefers a live video over a failed one', () => {
    expect(videoOf(rows)?.id).toBe('v');
    expect(videoOf([rows[0]!])?.id).toBe('v-failed');
    expect(videoOf([])).toBeNull();
  });

  it('polls only while a video settles; a failed video does not count for submit', () => {
    expect(mediaIsSettling(rows)).toBe(true);
    expect(mediaIsSettling([{ id: 'v', type: 'video', url: 'v', processingStatus: 'ready' }])).toBe(false);
    expect(hasUsableVideo(rows)).toBe(true);
    expect(hasUsableVideo([rows[0]!])).toBe(false);
    expect(hasUsableVideo(null)).toBe(false);
  });
});
