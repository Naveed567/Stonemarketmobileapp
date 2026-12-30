import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { errorMessage } from '@/api';
import { CheckRow } from '@/features/buyer/machinery/common/parts';
import { imageRejection } from '@/features/media/limits';
import { pickPhotos, pickVideo, recordVideo, takePhoto, type PickedVideo } from '@/features/media/pickers';
import { href, openExternal, webUrl, whatsappUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { Button, Card, Icon, Input, Text, showToast, type IconName } from '@/ui';

import { completeReviewVideo, createReviewVideoSession, reviewAuth, startReviewVideoUpload, uploadReviewPhoto, useSubmitReview } from '../api';
import {
  REVIEW_BODY_MAX,
  REVIEW_CITY_MAX,
  REVIEW_MAX_IMAGES,
  REVIEW_MAX_VIDEO_SECONDS,
  REVIEW_NAME_MAX,
  REVIEW_TITLE_MAX,
  allowsMedia,
  consentText,
  emptyReviewForm,
  firstProblem,
  photoSlotsLeft,
  reviewBody,
  reviewProblems,
  reviewVideoRejection,
  shareStoneMarketText,
  videoStatusText,
  type ReviewForm,
  type ReviewPath,
  type VideoPhase,
} from '../model';
import type { UploadedReviewImage } from '../types';
import { StarInput } from './Stars';

export interface ReviewFormViewProps {
  /** Which of the API's submission paths this form is on (decides media, wording, the body). */
  path: ReviewPath;
  /** Invite path: the one-time token — it is the identity of every call. */
  token?: string | null;
  /** Booking path: the completed service booking being rated. */
  bookingId?: string | null;
  prefillName?: string | null;
  prefillCity?: string | null;
  onSubmitted?: () => void;
}

interface VideoState {
  mediaId: string;
  fileName: string;
  percent: number;
  phase: VideoPhase;
}

/**
 * The review form of every path — the site's form: stars, title, review, name
 * and city, photos (≤ 5) and one video (≤ 60 s) where the path allows media,
 * the consent tick. Uploads bind to the token / the buyer on the server; the
 * review links them at submit. Ends on "Shukriya! Review received."
 */
export function ReviewFormView({ path, token, bookingId, prefillName, prefillCity, onSubmitted }: ReviewFormViewProps) {
  const s = useStyles();
  const router = useRouter();
  const auth = reviewAuth(token, useIsSignedIn('buyer'));
  const submit = useSubmitReview();
  const [form, setForm] = useState<ReviewForm>(() => emptyReviewForm({ name: prefillName, city: prefillCity }, path));
  const [tried, setTried] = useState(false);
  const [images, setImages] = useState<UploadedReviewImage[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(0);
  const [video, setVideo] = useState<VideoState | null>(null);
  const [startingVideo, setStartingVideo] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const stopVideo = useRef<(() => void) | null>(null);
  const set = (patch: Partial<ReviewForm>) => setForm((prev) => ({ ...prev, ...patch }));

  const media = allowsMedia(path);
  const booking = path === 'booking';
  const target = { token: path === 'invite' ? token : null, auth };

  // Leaving the form stops a running video upload.
  const stopUpload = useCallback(() => {
    stopVideo.current?.();
    stopVideo.current = null;
  }, []);
  useEffect(() => stopUpload, [stopUpload]);

  const addPhotos = async (source: 'camera' | 'gallery') => {
    const slots = photoSlotsLeft(images.length, uploadingPhotos);
    if (slots <= 0) {
      showToast({ kind: 'error', message: `Maximum ${REVIEW_MAX_IMAGES} photos` });
      return;
    }
    const taken = source === 'camera' ? await takePhoto() : null;
    const files = source === 'camera' ? (taken ? [taken] : []) : await pickPhotos(slots);
    for (const file of files) {
      const rejection = imageRejection({ bytes: file.bytes, mimeType: file.mimeType, fileName: file.name });
      if (rejection) {
        showToast({ kind: 'error', message: rejection });
        continue;
      }
      setUploadingPhotos((n) => n + 1);
      try {
        const uploaded = await uploadReviewPhoto(file, target);
        setImages((current) => (current.some((i) => i.id === uploaded.id) ? current : [...current, uploaded]));
      } catch (e) {
        showToast({ kind: 'error', message: errorMessage(e, 'That photo could not be uploaded. Try again.') });
      } finally {
        setUploadingPhotos((n) => Math.max(0, n - 1));
      }
    }
  };

  const addVideo = async (source: 'camera' | 'gallery') => {
    if (video || startingVideo) return;
    const file: PickedVideo | null = source === 'camera' ? await recordVideo(REVIEW_MAX_VIDEO_SECONDS) : await pickVideo();
    if (!file) return;
    const rejection = reviewVideoRejection(file);
    if (rejection) {
      showToast({ kind: 'error', message: rejection });
      return;
    }
    setStartingVideo(true);
    try {
      const session = await createReviewVideoSession(target);
      const mine = (v: VideoState | null) => !!v && v.mediaId === session.mediaId;
      setVideo({ mediaId: session.mediaId, fileName: file.name, percent: 0, phase: 'uploading' });
      stopVideo.current = startReviewVideoUpload(file, session, {
        onProgress: (percent) => setVideo((v) => (mine(v) && v ? { ...v, percent } : v)),
        onSuccess: () => {
          stopVideo.current = null;
          setVideo((v) => (mine(v) && v ? { ...v, percent: 100, phase: 'processing' } : v));
          // The server-side watcher still catches up when this acknowledgement is lost.
          void completeReviewVideo(session.mediaId, target).catch(() => undefined);
        },
        onError: () => {
          stopVideo.current = null;
          setVideo((v) => (mine(v) && v ? { ...v, phase: 'error' } : v));
          showToast({ kind: 'error', message: 'Video upload failed — check your connection and try again.' });
        },
      });
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'Could not start the video upload.') });
    } finally {
      setStartingVideo(false);
    }
  };
  const removeVideo = () => {
    stopUpload();
    setVideo(null);
  };

  const problems = reviewProblems(form, path, media ? (video?.phase ?? null) : null);
  const busy = submit.isPending || uploadingPhotos > 0 || startingVideo || video?.phase === 'uploading';

  const send = () => {
    setTried(true);
    const problem = firstProblem(problems);
    if (problem) {
      showToast({ kind: 'error', message: problem });
      return;
    }
    if (busy) return;
    const mediaIds = media ? [...images.map((i) => i.id), ...(video ? [video.mediaId] : [])] : [];
    submit.mutate(
      { body: reviewBody(form, { path, token, bookingId, mediaIds }), auth },
      {
        onSuccess: () => {
          setSubmitted(true);
          onSubmitted?.();
        },
        onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Your review was not sent. Try again.') }),
      },
    );
  };

  if (submitted)
    return (
      <Card style={s.done}>
        <Icon name="checkmark-circle" size={48} color="brand" />
        <Text variant="heading" align="center">
          {booking ? 'Thanks — review received.' : 'Shukriya! Review received.'}
        </Text>
        <Text color="muted" align="center">
          {booking ? 'Your review goes live once StoneMarket approves it.' : 'Our team checks every review before it goes live on the site — usually within a day.'}
        </Text>
        {media && video?.phase === 'processing' ? (
          <Text variant="caption" align="center">
            Your video is still processing — no need to wait, we take it from here.
          </Text>
        ) : null}
        <View style={s.doneActions}>
          <Button label="Share StoneMarket on WhatsApp" icon="logo-whatsapp" onPress={() => void openExternal(whatsappUrl('', shareStoneMarketText(webUrl('buyer', '/'))))} />
          <Button label="Browse stone reels" icon="film-outline" variant="secondary" onPress={() => router.replace(href(appRoutes.reels()))} />
          <Button label="Read all reviews" variant="ghost" onPress={() => router.replace(href(appRoutes.reviews))} />
        </View>
      </Card>
    );

  return (
    <Card style={s.form}>
      <View style={s.group}>
        <Text variant="bodyStrong">{booking ? 'How was the work?' : 'How was your StoneMarket experience?'}</Text>
        <StarInput value={form.rating} onChange={(rating) => set({ rating })} />
        {tried && problems.rating ? (
          <Text variant="caption" color="danger">
            {problems.rating}
          </Text>
        ) : null}
      </View>

      <Input label="Title" optional value={form.title} onChangeText={(title) => set({ title })} maxLength={REVIEW_TITLE_MAX} placeholder={booking ? undefined : 'e.g. Ziarat White for my lounge — great experience'} />
      <Input
        label="Your review"
        value={form.body}
        onChangeText={(body) => set({ body })}
        error={tried ? problems.body : undefined}
        placeholder={booking ? 'Finish quality, timing, how they handled the site…' : 'Ordering, rate negotiation, delivery — kaisa raha? What should other buyers know?'}
        multiline
        numberOfLines={5}
        maxLength={REVIEW_BODY_MAX}
      />
      <Input label="Your name" value={form.name} onChangeText={(name) => set({ name })} error={tried ? problems.name : undefined} maxLength={REVIEW_NAME_MAX} autoCapitalize="words" autoComplete="name" />
      <Input label="City" optional value={form.city} onChangeText={(city) => set({ city })} maxLength={REVIEW_CITY_MAX} autoCapitalize="words" />

      {media ? (
        <>
          <View style={s.group}>
            <Text variant="label">
              Photos <Text variant="caption">(up to {REVIEW_MAX_IMAGES})</Text>
            </Text>
            <View style={s.tiles}>
              {images.map((img) => (
                <View key={img.id} style={s.tile}>
                  <Image source={{ uri: img.url }} style={s.tileImage} contentFit="cover" />
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" hitSlop={10} style={s.remove} onPress={() => setImages((current) => current.filter((i) => i.id !== img.id))}>
                    <Icon name="close" size={14} color="white" />
                  </Pressable>
                </View>
              ))}
              {uploadingPhotos > 0 ? (
                <View style={[s.tile, s.tileDashed]} accessibilityLabel="Uploading photo">
                  <ActivityIndicator />
                </View>
              ) : null}
              {photoSlotsLeft(images.length, uploadingPhotos) > 0 ? (
                <>
                  <AddTile icon="camera-outline" label="Camera" accessibilityLabel="Take a photo" onPress={() => void addPhotos('camera')} />
                  <AddTile icon="images-outline" label="Gallery" accessibilityLabel="Choose photos from the gallery" onPress={() => void addPhotos('gallery')} />
                </>
              ) : null}
            </View>
          </View>

          <View style={s.group}>
            <Text variant="label">
              Video <Text variant="caption">(optional · up to {REVIEW_MAX_VIDEO_SECONDS}s)</Text>
            </Text>
            {video ? (
              <View style={s.videoBox}>
                <View style={s.videoHead}>
                  <Text variant="caption" numberOfLines={1} style={s.flex}>
                    {video.fileName}
                  </Text>
                  <Text variant="label" color={video.phase === 'error' ? 'danger' : 'ink'}>
                    {videoStatusText(video.phase, video.percent)}
                  </Text>
                </View>
                {video.phase === 'uploading' ? (
                  <View style={s.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: video.percent }}>
                    <View style={[s.bar, { width: `${video.percent}%` }]} />
                  </View>
                ) : null}
                {video.phase === 'processing' ? <Text variant="caption">You can submit now — the video finishes processing on its own.</Text> : null}
                <Button label="Remove" icon="trash-outline" variant="ghost" size="sm" fullWidth={false} style={s.start} onPress={removeVideo} />
              </View>
            ) : (
              <View style={s.videoButtons}>
                <Button label="Add a video" icon="videocam-outline" variant="secondary" loading={startingVideo} disabled={startingVideo} style={s.flex} onPress={() => void addVideo('gallery')} />
                <Button label="Record" icon="camera-outline" variant="secondary" disabled={startingVideo} style={s.flex} onPress={() => void addVideo('camera')} />
              </View>
            )}
          </View>
        </>
      ) : null}

      <CheckRow checked={form.consent} onChange={(consent) => set({ consent })} title={consentText(path)} />
      {tried && problems.consent ? (
        <Text variant="caption" color="danger">
          {problems.consent}
        </Text>
      ) : null}

      <Button label={booking ? 'Send review' : 'Submit review'} icon={booking ? 'star' : 'send'} loading={submit.isPending} disabled={busy} onPress={send} />
      {video?.phase === 'uploading' ? (
        <Text variant="caption" align="center">
          Wait for the video upload to finish ({video.percent}%)…
        </Text>
      ) : null}
      <Text variant="caption" align="center">
        Reviews are checked by the StoneMarket team before going live.
      </Text>
    </Card>
  );
}

function AddTile({ icon, label, accessibilityLabel, onPress }: { icon: IconName; label: string; accessibilityLabel: string; onPress: () => void }) {
  const s = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [s.tile, s.tileDashed, pressed && s.pressed]}>
      <Icon name={icon} size={20} color="muted" />
      <Text variant="caption">{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  start: { alignSelf: 'flex-start' },
  pressed: { opacity: 0.7 },
  form: { gap: t.spacing.lg },
  group: { gap: t.spacing.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  tile: { width: 84, height: 84, borderRadius: t.radii.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 3, backgroundColor: t.colors.surfaceAlt },
  tileDashed: { borderWidth: 1, borderStyle: 'dashed', borderColor: t.colors.lineStrong, backgroundColor: t.colors.surface },
  tileImage: { width: '100%', height: '100%' },
  remove: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(10, 27, 19, 0.72)' },
  videoBox: { gap: t.spacing.sm, padding: t.spacing.md, borderRadius: t.radii.sm, borderWidth: 1, borderColor: t.colors.line },
  videoHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  videoButtons: { flexDirection: 'row', gap: t.spacing.sm },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: t.colors.surfaceAlt },
  bar: { height: '100%', borderRadius: 4, backgroundColor: t.colors.brand },
  done: { alignItems: 'center', gap: t.spacing.md, paddingVertical: t.spacing.xxl },
  doneActions: { alignSelf: 'stretch', gap: t.spacing.sm, marginTop: t.spacing.sm },
}));
