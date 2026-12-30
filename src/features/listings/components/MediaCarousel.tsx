import { useEvent, useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, View, useWindowDimensions } from 'react-native';

import { PhotoViewer } from '@/features/buyer/kit/PhotoViewer';
import { trackEvent } from '@/lib/analytics';
import { makeStyles } from '@/theme';
import { Icon, IconButton, Text } from '@/ui';

import { orderedMedia } from '../format';
import type { ListingMedia } from '../types';

export interface MediaCarouselProps {
  listingId: string;
  media: readonly ListingMedia[];
  coverUrl: string | null;
  /** Used in image descriptions for screen readers. */
  title: string;
  /**
   * Distance of the video's mute button from the top of the media (default 12).
   * A screen that floats its own buttons over the media (the stone detail page)
   * passes a larger value so the two never overlap.
   */
  controlsTop?: number;
}

/** expo-video players are mutable native objects; the write lives outside the components. */
const setPlayerMuted = (player: VideoPlayer, muted: boolean): void => {
  player.muted = muted;
};

/**
 * Detail-page media: swipeable pages, videos first. A video shows its poster
 * and a play button — nothing streams until the buyer taps play (the web
 * never preloads video either); playback has a mute button and the native
 * controls (seek, fullscreen) and stops when the page is swiped away or the
 * screen loses focus. Tapping a photo opens the full-screen viewer
 * (pinch-zoom, swipe). Every section's detail screen uses it: map the
 * section's media rows to `ListingMedia` (`id`, `type`, `url`, `thumbnailUrl`,
 * `fallbackUrl`, `isCover`).
 */
export function MediaCarousel({ listingId, media, coverUrl, title, controlsTop = 12 }: MediaCarouselProps) {
  const s = useStyles();
  const { width } = useWindowDimensions();
  const height = Math.round(Math.min(width * 1.05, 460));
  const items = useMemo(() => orderedMedia(media), [media]);
  const [index, setIndex] = useState(0);
  const photos = useMemo(() => items.filter((m) => m.type === 'image').map((m) => m.url), [items]);
  const [viewerAt, setViewerAt] = useState<number | null>(null);

  if (!items.length) {
    return (
      <View style={[s.empty, { height: Math.round(width * 0.6) }]}>
        <Icon name="image-outline" size={36} color="subtle" />
        <Text variant="caption">No photos yet</Text>
      </View>
    );
  }

  return (
    <View style={s.root}>
      <FlatList
        data={items}
        horizontal
        pagingEnabled
        keyExtractor={(m) => m.id}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        getItemLayout={(_data, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) =>
          item.type === 'video' ? (
            <VideoSlide media={item} listingId={listingId} poster={item.thumbnailUrl ?? coverUrl} width={width} height={height} active={i === index} controlsTop={controlsTop} />
          ) : (
            <Pressable accessibilityRole="imagebutton" accessibilityLabel={`${title} — photo ${i + 1} of ${items.length}. Open full screen`} onPress={() => setViewerAt(Math.max(0, photos.indexOf(item.url)))}>
              <Image source={{ uri: item.url }} style={{ width, height }} contentFit="cover" transition={150} />
            </Pressable>
          )
        }
      />
      {items.length > 1 ? (
        <View style={s.counter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text variant="caption" color="white" maxFontSizeMultiplier={1.2}>
            {index + 1} / {items.length}
          </Text>
        </View>
      ) : null}
      <PhotoViewer visible={viewerAt !== null} photos={photos} initialIndex={viewerAt ?? 0} title={title} onClose={() => setViewerAt(null)} />
    </View>
  );
}

interface VideoSlideProps {
  media: ListingMedia;
  listingId: string;
  poster: string | null;
  width: number;
  height: number;
  /** False once the buyer swipes to another page — playback stops. */
  active: boolean;
  controlsTop: number;
}

function VideoSlide({ media, listingId, poster, width, height, active, controlsTop }: VideoSlideProps) {
  const s = useStyles();
  const focused = useIsFocused();
  const [started, setStarted] = useState(false);
  // Leaving the screen (another screen pushed, tab changed) releases the player; coming back shows the poster again.
  useFocusEffect(useCallback(() => () => setStarted(false), []));
  const playing = started && active && focused;

  return (
    <View style={{ width, height }}>
      {playing ? (
        <VideoPlayback media={media} listingId={listingId} width={width} height={height} controlsTop={controlsTop} />
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Play video" onPress={() => setStarted(true)} style={s.fill}>
          {poster ? <Image source={{ uri: poster }} style={s.fill} contentFit="cover" transition={150} /> : null}
          <View style={s.playWrap}>
            <View style={s.playButton}>
              <Icon name="play" size={28} color="white" style={s.playIcon} />
            </View>
          </View>
        </Pressable>
      )}
    </View>
  );
}

/**
 * Bunny Stream playback: the HLS playlist first (adaptive, keeps HDR phone
 * footage looking right); the 480p MP4 only when HLS fails — the same order as
 * the web player.
 */
function VideoPlayback({ media, listingId, width, height, controlsTop }: Omit<VideoSlideProps, 'poster' | 'active'>) {
  const s = useStyles();
  const [useFallback, setUseFallback] = useState(false);
  const [muted, setMuted] = useState(false);
  const source = useFallback && media.fallbackUrl ? media.fallbackUrl : media.url;
  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
    p.muted = muted;
    p.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  useEventListener(player, 'statusChange', (event) => {
    if (event.status !== 'error') return;
    if (!useFallback && media.fallbackUrl) setUseFallback(true);
    else trackEvent('video_error_shown', { listingId, mediaId: media.id });
  });

  if (status === 'error' && (useFallback || !media.fallbackUrl)) {
    return (
      <View style={[s.videoError, { width, height }]} accessibilityRole="alert">
        <Icon name="alert-circle-outline" size={28} color="white" />
        <Text color="white" align="center">
          This video could not be played. Check your connection and try again.
        </Text>
      </View>
    );
  }
  return (
    <View style={{ width, height }}>
      <VideoView player={player} style={{ width, height }} contentFit="contain" nativeControls fullscreenOptions={{ enable: true }} />
      <IconButton
        icon={muted ? 'volume-mute' : 'volume-high'}
        accessibilityLabel={muted ? 'Unmute video' : 'Mute video'}
        variant="overlay"
        style={[s.mute, { top: controlsTop }]}
        onPress={() => {
          setPlayerMuted(player, !muted);
          setMuted(!muted);
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { backgroundColor: t.colors.mediaBackdrop },
  empty: { alignItems: 'center', justifyContent: 'center', gap: t.spacing.sm, backgroundColor: t.colors.surfaceAlt },
  fill: { flex: 1, backgroundColor: t.colors.mediaBackdrop },
  playWrap: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  playButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8, 94, 60, 0.92)',
  },
  playIcon: { marginLeft: 4 },
  counter: {
    position: 'absolute',
    right: t.spacing.md,
    bottom: t.spacing.md,
    paddingHorizontal: t.spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: t.radii.pill,
    backgroundColor: 'rgba(10, 27, 19, 0.62)',
  },
  mute: { position: 'absolute', right: t.spacing.md },
  videoError: { alignItems: 'center', justifyContent: 'center', gap: t.spacing.sm, padding: t.spacing.xxl, backgroundColor: t.colors.mediaBackdrop },
}));
