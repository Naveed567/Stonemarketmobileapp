import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorMessage } from '@/api';
import { haptic } from '@/lib/haptics';
import { makeStyles, useTheme } from '@/theme';
import { Badge, Banner, Button, Icon, IconButton, Sheet, Text, showToast } from '@/ui';

import type { LocalFile } from '../image-upload';
import { formatBytes, imageRejection, photoSlotsLeft, videoLimitText, videoRejection, VIDEO_RULES } from '../limits';
import { pickPhotos, pickVideo, recordVideo, takePhoto, type PickedVideo } from '../pickers';
import { MEDIA_TARGETS, type MediaTargetKey } from '../targets';
import { photosOf, videoOf, type SellerMediaRow } from '../types';
import { uploadStatusText } from '../upload-machine';
import { cancelUpload, clearFinished, enqueueVideo, pauseUpload, resumeUpload, retryUpload, useVideoUpload } from '../video-uploads';

export interface MediaEditorProps {
  target: MediaTargetKey;
  /** The saved item; null while the form has not been saved yet. */
  itemId: string | null;
  media: readonly SellerMediaRow[];
  /** Refetch the item (after an upload, a delete, a cover change). */
  onChanged: () => void | Promise<unknown>;
  /**
   * Called before the first upload of an unsaved form: save a draft and return
   * its id, or null when the form is not ready (the form shows its own errors).
   */
  ensureItem?: () => Promise<string | null>;
  /** Which parts to show (provider profile: one photo, one intro video). */
  photos?: boolean;
  video?: boolean;
  photosTitle?: string;
  photosHint?: string;
  videoTitle?: string;
  videoHint?: string;
  /** Shown under the video title ("Required to submit for review"). */
  videoRequired?: boolean;
  disabled?: boolean;
}

interface LocalPhoto {
  key: string;
  file: LocalFile;
  progress: number;
  error: string | null;
}

/**
 * Photos + video of one item: add from the camera or the gallery (several
 * photos at once), progress per file, remove, choose the cover (stone), and
 * the resumable video upload with pause / resume / retry. Works for every
 * section through `MEDIA_TARGETS`.
 */
export function MediaEditor({
  target,
  itemId,
  media,
  onChanged,
  ensureItem,
  photos: showPhotos = true,
  video: showVideo = true,
  photosTitle = 'Photos',
  photosHint,
  videoTitle = 'Video',
  videoHint,
  videoRequired,
  disabled,
}: MediaEditorProps) {
  const s = useStyles();
  const t = useTheme();
  const spec = MEDIA_TARGETS[target];
  const photos = photosOf(media);
  const video = videoOf(media);
  const job = useVideoUpload(target, itemId);

  const [local, setLocal] = useState<LocalPhoto[]>([]);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [videoSheet, setVideoSheet] = useState(false);
  const [selected, setSelected] = useState<SellerMediaRow | null>(null);
  const [viewer, setViewer] = useState<SellerMediaRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const uploading = useRef(false);

  // A finished job has done its work once the server row shows up.
  useEffect(() => {
    if (job?.phase === 'done' && itemId) {
      void Promise.resolve(onChanged()).finally(() => clearFinished(target, itemId));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.phase]);

  const slots = photoSlotsLeft(spec.maxPhotos, photos.length, local.filter((p) => !p.error).length);

  const resolveId = async (): Promise<string | null> => {
    if (itemId) return itemId;
    if (!ensureItem) return null;
    const id = await ensureItem();
    if (!id) showToast({ kind: 'error', message: 'Fill in the details above first — your photos are saved with the draft.' });
    return id;
  };

  const runPhotoQueue = async (id: string, queue: LocalPhoto[]): Promise<void> => {
    if (uploading.current) return;
    uploading.current = true;
    let ok = 0;
    for (const item of queue) {
      try {
        await spec.uploadImage(id, item.file, (progress) => setLocal((list) => list.map((p) => (p.key === item.key ? { ...p, progress } : p))));
        ok += 1;
        setLocal((list) => list.filter((p) => p.key !== item.key));
        await onChanged();
      } catch (e) {
        setLocal((list) => list.map((p) => (p.key === item.key ? { ...p, error: errorMessage(e, 'Upload failed') } : p)));
      }
    }
    uploading.current = false;
    if (ok) haptic('success');
  };

  const addPhotos = async (files: LocalFile[]): Promise<void> => {
    if (!files.length) return;
    const accepted: LocalPhoto[] = [];
    for (const file of files.slice(0, slots)) {
      const problem = imageRejection({ bytes: file.bytes, mimeType: file.mimeType, fileName: file.name });
      if (problem) showToast({ kind: 'error', message: problem });
      else accepted.push({ key: `${Date.now()}-${accepted.length}-${file.name}`, file, progress: 0, error: null });
    }
    if (files.length > slots) showToast({ kind: 'info', message: `Only ${spec.maxPhotos} photos fit — the rest were left out.` });
    if (!accepted.length) return;
    const id = await resolveId();
    if (!id) return;
    setLocal((list) => [...list, ...accepted]);
    await runPhotoQueue(id, accepted);
  };

  const retryPhoto = async (photo: LocalPhoto): Promise<void> => {
    const id = await resolveId();
    if (!id) return;
    const fresh = { ...photo, error: null, progress: 0 };
    setLocal((list) => list.map((p) => (p.key === photo.key ? fresh : p)));
    await runPhotoQueue(id, [fresh]);
  };

  const removeMedia = (row: SellerMediaRow, what: string) => {
    if (!itemId) return;
    Alert.alert(`Remove this ${what}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          setBusyId(row.id);
          spec
            .removeMedia(itemId, row.id)
            .then(() => onChanged())
            .catch((e: unknown) => showToast({ kind: 'error', message: errorMessage(e) }))
            .finally(() => setBusyId(null));
        },
      },
    ]);
  };

  const makeCover = (row: SellerMediaRow) => {
    if (!itemId || !spec.setCover) return;
    setBusyId(row.id);
    spec
      .setCover(itemId, row.id)
      .then(() => onChanged())
      .then(() => showToast({ kind: 'success', message: 'Cover photo updated.' }))
      .catch((e: unknown) => showToast({ kind: 'error', message: errorMessage(e) }))
      .finally(() => setBusyId(null));
  };

  const addVideo = async (file: PickedVideo | null): Promise<void> => {
    if (!file) return;
    const problem = videoRejection(spec.videoKind, { durationMs: file.durationMs, bytes: file.bytes, mimeType: file.mimeType, fileName: file.name });
    if (problem) {
      haptic('error');
      Alert.alert('This video cannot be used', problem);
      return;
    }
    const id = await resolveId();
    if (!id) return;
    // A failed row does not block a new session, but it must not stay on the item.
    if (video?.processingStatus === 'failed') await spec.removeMedia(id, video.id).catch(() => undefined);
    enqueueVideo({ target, targetId: id, file });
    showToast({ kind: 'info', message: 'Uploading your video. You can keep working — it continues in the app.' });
  };

  const cancelJob = () => {
    if (!job) return;
    Alert.alert('Cancel this upload?', 'The part already sent is discarded.', [
      { text: 'Keep uploading', style: 'cancel' },
      {
        text: 'Cancel upload',
        style: 'destructive',
        onPress: () => {
          const mediaId = job.session?.mediaId;
          cancelUpload(job.id);
          if (mediaId && itemId) void spec.removeMedia(itemId, mediaId).catch(() => undefined).then(() => onChanged());
        },
      },
    ]);
  };

  const jobOpen = job && job.phase !== 'done';
  const videoRule = VIDEO_RULES[spec.videoKind];

  return (
    <View style={s.root}>
      {showPhotos ? (
        <View style={s.block}>
          <View style={s.titleRow}>
            <Text variant="subheading">{photosTitle}</Text>
            <Text variant="caption">
              {photos.length} of {spec.maxPhotos}
            </Text>
          </View>
          {photosHint ? <Text variant="caption">{photosHint}</Text> : null}
          <View style={s.grid}>
            {photos.map((photo) => (
              <Pressable
                key={photo.id}
                accessibilityRole="button"
                accessibilityLabel={photo.isCover ? 'Cover photo. Options' : 'Photo. Options'}
                disabled={disabled}
                onPress={() => setSelected(photo)}
                style={s.tile}
              >
                <Image source={{ uri: photo.url }} style={s.tileImage} contentFit="cover" transition={120} />
                {photo.isCover && spec.setCover ? <Badge label="Cover" tone="brand" style={s.coverBadge} /> : null}
                {busyId === photo.id ? (
                  <View style={s.tileOverlay}>
                    <ActivityIndicator color={t.colors.white} />
                  </View>
                ) : null}
              </Pressable>
            ))}
            {local.map((photo) => (
              <Pressable
                key={photo.key}
                accessibilityRole="button"
                accessibilityLabel={photo.error ? `Photo failed: ${photo.error}. Tap to retry` : `Uploading photo, ${photo.progress}%`}
                disabled={!photo.error}
                onPress={() => void retryPhoto(photo)}
                onLongPress={() => setLocal((list) => list.filter((p) => p.key !== photo.key))}
                style={s.tile}
              >
                <Image source={{ uri: photo.file.uri }} style={s.tileImage} contentFit="cover" />
                <View style={s.tileOverlay}>
                  {photo.error ? (
                    <>
                      <Icon name="refresh" size={22} color="white" />
                      <Text variant="caption" color="white" align="center" numberOfLines={2}>
                        Tap to retry
                      </Text>
                    </>
                  ) : (
                    <>
                      <ActivityIndicator color={t.colors.white} />
                      <Text variant="caption" color="white">
                        {photo.progress}%
                      </Text>
                    </>
                  )}
                </View>
              </Pressable>
            ))}
            {slots > 0 && !disabled ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Add photos" onPress={() => setPhotoSheet(true)} style={[s.tile, s.addTile]}>
                <Icon name="camera-outline" size={26} color="brand" />
                <Text variant="caption" color="brand">
                  Add photos
                </Text>
              </Pressable>
            ) : null}
          </View>
          {local.some((p) => p.error) ? <Text variant="caption" color="danger">{local.find((p) => p.error)?.error} Long-press a failed photo to discard it.</Text> : null}
        </View>
      ) : null}

      {showVideo ? (
        <View style={s.block}>
          <View style={s.titleRow}>
            <Text variant="subheading">{videoTitle}</Text>
            <Text variant="caption">{videoRequired ? 'Required' : 'Optional'}</Text>
          </View>
          <Text variant="caption">{videoHint ?? videoLimitText(spec.videoKind)}</Text>

          {jobOpen ? (
            <View style={s.videoCard}>
              <View style={s.videoRow}>
                <View style={s.videoIcon}>
                  <Icon name={job.phase === 'failed' ? 'alert-circle-outline' : 'cloud-upload-outline'} size={22} color={job.phase === 'failed' ? 'danger' : 'brand'} />
                </View>
                <View style={s.videoTexts}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {job.fileName}
                  </Text>
                  <Text variant="caption" color={job.phase === 'failed' ? 'danger' : 'muted'} accessibilityLiveRegion="polite">
                    {uploadStatusText(job)}
                    {job.bytes > 0 && job.phase !== 'failed' ? ` · ${formatBytes(job.bytesSent)} of ${formatBytes(job.bytes)}` : ''}
                  </Text>
                </View>
              </View>
              <View style={s.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: job.progress }}>
                <View style={[s.bar, job.phase === 'failed' && s.barFailed, { width: `${job.progress}%` }]} />
              </View>
              <View style={s.actions}>
                {job.phase === 'uploading' || job.phase === 'starting' || job.phase === 'queued' ? (
                  <Button label="Pause" icon="pause" variant="secondary" size="sm" onPress={() => pauseUpload(job.id)} />
                ) : null}
                {job.phase === 'paused' ? <Button label="Resume" icon="play" size="sm" onPress={() => resumeUpload(job.id)} /> : null}
                {job.phase === 'failed' ? <Button label="Retry" icon="refresh" size="sm" onPress={() => retryUpload(job.id)} /> : null}
                {job.phase !== 'confirming' ? <Button label="Cancel" variant="ghost" size="sm" onPress={cancelJob} /> : null}
              </View>
            </View>
          ) : video ? (
            <View style={s.videoCard}>
              <View style={s.videoRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Play video"
                  disabled={video.processingStatus !== 'ready'}
                  onPress={() => setViewer(video)}
                  style={s.videoThumb}
                >
                  {video.thumbnailUrl && video.processingStatus === 'ready' ? (
                    <Image source={{ uri: video.thumbnailUrl }} style={s.tileImage} contentFit="cover" />
                  ) : null}
                  <View style={s.tileOverlay}>
                    {video.processingStatus === 'ready' ? (
                      <Icon name="play" size={22} color="white" />
                    ) : video.processingStatus === 'failed' ? (
                      <Icon name="alert-circle-outline" size={22} color="white" />
                    ) : (
                      <ActivityIndicator color={t.colors.white} />
                    )}
                  </View>
                </Pressable>
                <View style={s.videoTexts}>
                  <Text variant="bodyStrong">
                    {video.processingStatus === 'ready'
                      ? 'Video ready'
                      : video.processingStatus === 'failed'
                        ? 'Video could not be used'
                        : video.processingStatus === 'uploading'
                          ? 'Waiting for the upload'
                          : 'Processing the video…'}
                  </Text>
                  <Text variant="caption" color={video.processingStatus === 'failed' ? 'danger' : 'muted'}>
                    {video.processingStatus === 'ready'
                      ? video.durationSeconds
                        ? `${Math.floor(video.durationSeconds / 60)}:${String(Math.round(video.durationSeconds % 60)).padStart(2, '0')} · tap to play`
                        : 'Tap to play'
                      : video.processingStatus === 'failed'
                        ? video.failureReason || 'The video could not be processed — remove it and upload it again.'
                        : video.processingStatus === 'uploading'
                          ? 'The upload did not finish on this phone. Remove it and upload the video again.'
                          : 'This takes a few minutes. You can submit for review meanwhile.'}
                  </Text>
                </View>
              </View>
              {!disabled ? (
                <View style={s.actions}>
                  {video.processingStatus === 'ready' ? <Button label="Replace" icon="swap-horizontal" variant="secondary" size="sm" onPress={() => setVideoSheet(true)} /> : null}
                  <Button label="Remove" variant="ghost" size="sm" loading={busyId === video.id} onPress={() => removeMedia(video, 'video')} />
                </View>
              ) : null}
            </View>
          ) : !disabled ? (
            <View style={s.videoButtons}>
              <Button label="Record video" icon="videocam-outline" onPress={() => void recordVideo(videoRule.maxSeconds).then(addVideo)} style={s.flex} />
              <Button label="Choose video" icon="film-outline" variant="secondary" onPress={() => void pickVideo().then(addVideo)} style={s.flex} />
            </View>
          ) : (
            <Banner tone="info" message="No video yet." />
          )}
        </View>
      ) : null}

      <Sheet visible={photoSheet} onClose={() => setPhotoSheet(false)} title="Add photos" description={`${slots} more ${slots === 1 ? 'photo fits' : 'photos fit'}.`}>
        <View style={s.sheetActions}>
          <Button
            label="Take a photo"
            icon="camera-outline"
            onPress={() => {
              setPhotoSheet(false);
              void takePhoto().then((file) => addPhotos(file ? [file] : []));
            }}
          />
          <Button
            label="Choose from gallery"
            icon="images-outline"
            variant="secondary"
            onPress={() => {
              setPhotoSheet(false);
              void pickPhotos(slots).then(addPhotos);
            }}
          />
        </View>
      </Sheet>

      <Sheet visible={videoSheet} onClose={() => setVideoSheet(false)} title="Replace the video" description={`The current video is removed. ${videoLimitText(spec.videoKind)}.`}>
        <View style={s.sheetActions}>
          <Button
            label="Record video"
            icon="videocam-outline"
            onPress={() => {
              setVideoSheet(false);
              void recordVideo(videoRule.maxSeconds).then(replaceVideo);
            }}
          />
          <Button
            label="Choose video"
            icon="film-outline"
            variant="secondary"
            onPress={() => {
              setVideoSheet(false);
              void pickVideo().then(replaceVideo);
            }}
          />
        </View>
      </Sheet>

      <Sheet visible={!!selected} onClose={() => setSelected(null)} title="Photo">
        <View style={s.sheetActions}>
          <Button
            label="View"
            icon="expand-outline"
            variant="secondary"
            onPress={() => {
              setViewer(selected);
              setSelected(null);
            }}
          />
          {spec.setCover && selected && !selected.isCover ? (
            <Button
              label="Use as cover photo"
              icon="star-outline"
              variant="secondary"
              onPress={() => {
                makeCover(selected);
                setSelected(null);
              }}
            />
          ) : null}
          <Button
            label="Remove"
            icon="trash-outline"
            variant="danger"
            onPress={() => {
              if (selected) removeMedia(selected, 'photo');
              setSelected(null);
            }}
          />
        </View>
      </Sheet>

      <MediaViewer media={viewer} onClose={() => setViewer(null)} />
    </View>
  );

  async function replaceVideo(file: PickedVideo | null): Promise<void> {
    if (!file || !itemId) return;
    const problem = videoRejection(spec.videoKind, { durationMs: file.durationMs, bytes: file.bytes, mimeType: file.mimeType, fileName: file.name });
    if (problem) {
      Alert.alert('This video cannot be used', problem);
      return;
    }
    try {
      if (video) await spec.removeMedia(itemId, video.id);
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e) });
      return;
    }
    enqueueVideo({ target, targetId: itemId, file });
    await onChanged();
  }
}

/** Full-screen look at one photo or video of the item (also used for local previews). */
export function MediaViewer({ media, onClose }: { media: Pick<SellerMediaRow, 'type' | 'url' | 'fallbackUrl'> | null; onClose: () => void }) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!media} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.viewer}>
        {media?.type === 'video' ? <VideoPane uri={media.url} /> : media ? <Image source={{ uri: media.url }} style={s.viewerMedia} contentFit="contain" /> : null}
        <IconButton icon="close" accessibilityLabel="Close" variant="overlay" onPress={onClose} style={[s.viewerClose, { top: insets.top + 8 }]} />
      </View>
    </Modal>
  );
}

function VideoPane({ uri }: { uri: string }) {
  const s = useStyles();
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });
  return <VideoView player={player} style={s.viewerMedia} contentFit="contain" nativeControls />;
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.xl },
  block: { gap: t.spacing.sm },
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  tile: { width: '31.5%', aspectRatio: 1, borderRadius: t.radii.md, overflow: 'hidden', backgroundColor: t.colors.surfaceAlt },
  tileImage: { width: '100%', height: '100%' },
  tileOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(10, 27, 19, 0.5)',
    padding: 4,
  },
  addTile: { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.colors.brand, backgroundColor: t.colors.brandTint },
  coverBadge: { position: 'absolute', left: 6, top: 6 },
  videoCard: { gap: t.spacing.md, padding: t.spacing.md, borderRadius: t.radii.md, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface },
  videoRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  videoIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.brandTint },
  videoThumb: { width: 72, height: 72, borderRadius: t.radii.sm, overflow: 'hidden', backgroundColor: t.colors.mediaBackdrop },
  videoTexts: { flex: 1, gap: 2 },
  track: { height: 6, borderRadius: 3, backgroundColor: t.colors.surfaceAlt, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3, backgroundColor: t.colors.brand },
  barFailed: { backgroundColor: t.colors.danger },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  videoButtons: { flexDirection: 'row', gap: t.spacing.sm },
  sheetActions: { gap: t.spacing.sm, paddingBottom: t.spacing.sm },
  viewer: { flex: 1, backgroundColor: t.colors.mediaBackdrop, justifyContent: 'center' },
  viewerMedia: { width: '100%', height: '100%' },
  viewerClose: { position: 'absolute', right: 12 },
}));
