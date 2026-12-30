import { useEvent, useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { SaveButton } from '@/features/buyer/saved';
import { formatListingPrice } from '@/features/listings/format';
import type { ListingMedia, PublicListing } from '@/features/listings/types';
import { trackEvent } from '@/lib/analytics';
import { makeStyles } from '@/theme';
import { Button, Icon, IconButton, Text } from '@/ui';

import { recordReelSignal } from '../api';
import { NOT_SEEN, playerMounted, reelPoster, reelVideo, seenAfter, shouldPlay, type Seen } from '../model';

export interface ReelItemProps {
  listing: PublicListing;
  width: number;
  height: number;
  /** This reel is the one on screen — the only one that may hold a player. */
  active: boolean;
  /** The reels screen is in front (not covered by another screen). */
  focused: boolean;
  /** The app is in the foreground. */
  appActive: boolean;
  /** Wi-Fi: play by itself. Mobile data / metered: wait for a tap on each reel. */
  autoplay: boolean;
  muted: boolean;
  /** Bottom safe-area inset, so the overlay clears the gesture bar. */
  bottomInset: number;
  onToggleMute: () => void;
  onOpen: (listing: PublicListing) => void;
  onShare: (listing: PublicListing) => void;
}

/** expo-video players are mutable native objects; the writes live outside the components. */
const applyPlayback = (player: VideoPlayer, play: boolean): void => {
  if (play) player.play();
  else player.pause();
};
const applyMuted = (player: VideoPlayer, muted: boolean): void => {
  player.muted = muted;
};

/**
 * One full-screen reel: the poster, the video while this reel is the active
 * one (muted, looping; tap to pause), and the overlay — city, stone, price,
 * "Verified seller — <city>", "View listing", save, share. No seller contact:
 * everything leads to the listing, whose CTAs go to StoneMarket.
 */
export const ReelItem = memo(function ReelItem({ listing, width, height, active, focused, appActive, autoplay, muted, bottomInset, onToggleMute, onOpen, onShare }: ReelItemProps) {
  const s = useStyles();
  const video = reelVideo(listing);
  const poster = reelPoster(listing);
  const [paused, setPaused] = useState(false);
  const [started, setStarted] = useState(false);

  // Swiping away clears a manual pause and a manual start (derived during render — no effect).
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) {
      setPaused(false);
      setStarted(false);
    }
  }

  const playback = { active, focused, appActive, paused, autoplay, started };
  const mounted = !!video && playerMounted(playback);
  const playing = mounted && shouldPlay(playback);

  // `reel_watched` + the taste signal: measured from when the reel becomes the watched one until it stops being it.
  const seen = useRef<Seen>(NOT_SEEN);
  const onProgress = useCallback((fraction: number) => {
    seen.current = seenAfter(seen.current, fraction);
  }, []);
  const listingId = listing.id;
  useEffect(() => {
    if (!active || !focused) return;
    const since = Date.now();
    seen.current = NOT_SEEN;
    return () => {
      const ms = Math.max(0, Date.now() - since);
      const { fraction, loops } = seen.current;
      trackEvent('reel_watched', { listingId, meta: { watchMs: ms } });
      recordReelSignal(listingId, { kind: 'watch', ms, fraction, loops });
    };
  }, [active, focused, listingId]);

  const onTap = () => {
    if (!video) return;
    if (!mounted) setStarted(true);
    else setPaused((p) => !p);
  };
  const showPlay = !!video && active && (!mounted || paused);

  return (
    <View style={[s.root, { width, height }]}>
      {poster ? <Image source={{ uri: poster }} style={s.fill} contentFit="contain" recyclingKey={listing.id} accessibilityIgnoresInvertColors /> : null}
      {mounted && video ? <ReelPlayer key={video.id} media={video} listingId={listing.id} play={playing} muted={muted} onProgress={onProgress} /> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={!video ? `${listing.stoneName} — photo` : showPlay ? 'Play video' : 'Pause video'}
        disabled={!video}
        onPress={onTap}
        style={s.fill}
      >
        {showPlay ? (
          <View style={s.center}>
            <View style={s.playButton}>
              <Icon name="play" size={30} color="white" style={s.playIcon} />
            </View>
            {!autoplay && !started ? (
              <View style={s.hint}>
                <Text variant="caption" color="white" align="center">
                  You are on mobile data — tap to play this video.
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </Pressable>

      <View style={[s.rail, { bottom: bottomInset + 172 }]}>
        {video ? <IconButton icon={muted ? 'volume-mute' : 'volume-high'} accessibilityLabel={muted ? 'Unmute video' : 'Mute video'} variant="overlay" onPress={onToggleMute} /> : null}
        <SaveButton listing={listing} variant="overlay" />
        <IconButton icon="share-social-outline" accessibilityLabel="Share this listing" variant="overlay" onPress={() => onShare(listing)} />
      </View>

      <View style={[s.info, { paddingBottom: bottomInset + 16 }]}>
        <View style={s.cityPill}>
          <Icon name="location-outline" size={13} color="white" />
          <Text variant="caption" color="white" numberOfLines={1}>
            {listing.city}
          </Text>
        </View>
        <Text variant="title" color="white" numberOfLines={2}>
          {listing.stoneName || listing.title}
        </Text>
        <Text variant="subheading" color="white" numberOfLines={1}>
          {formatListingPrice(listing)}
        </Text>
        {listing.seller?.label ? (
          <Text variant="caption" color="white" numberOfLines={1} style={s.quiet}>
            {listing.seller.label}
          </Text>
        ) : null}
        <Button label="View listing" icon="information-circle-outline" style={s.cta} accessibilityLabel={`View listing: ${listing.title}`} onPress={() => onOpen(listing)} />
      </View>
    </View>
  );
});

interface ReelPlayerProps {
  media: ListingMedia;
  listingId: string;
  play: boolean;
  muted: boolean;
  /** Playback position as a fraction of the duration, about twice a second. */
  onProgress: (fraction: number) => void;
}

/**
 * The ONE video player of the feed — mounted only inside the active reel.
 * Bunny Stream HLS first, the MP4 rendition when HLS fails (the web player's
 * order). The poster underneath stays visible until the first frame renders.
 */
function ReelPlayer({ media, listingId, play, muted, onProgress }: ReelPlayerProps) {
  const s = useStyles();
  const [useFallback, setUseFallback] = useState(false);
  const [firstFrame, setFirstFrame] = useState(false);
  const source = useFallback && media.fallbackUrl ? media.fallbackUrl : media.url;
  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = muted;
    p.timeUpdateEventInterval = 0.5;
    if (play) p.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  useEffect(() => applyPlayback(player, play), [player, play]);
  useEffect(() => applyMuted(player, muted), [player, muted]);

  useEventListener(player, 'statusChange', (event) => {
    if (event.status !== 'error') return;
    if (!useFallback && media.fallbackUrl) setUseFallback(true);
    else trackEvent('video_error_shown', { listingId, mediaId: media.id });
  });
  useEventListener(player, 'timeUpdate', (event) => {
    const duration = player.duration;
    if (duration > 0) onProgress(event.currentTime / duration);
  });

  if (status === 'error' && (useFallback || !media.fallbackUrl)) {
    return (
      <View style={[s.fill, s.center, s.error]} accessibilityRole="alert" pointerEvents="none">
        <Icon name="alert-circle-outline" size={28} color="white" />
        <Text color="white" align="center">
          This video could not be played. Check your connection and try again.
        </Text>
      </View>
    );
  }
  return (
    <View style={s.fill} pointerEvents="none">
      <VideoView player={player} style={[s.fill, !firstFrame && s.hidden]} contentFit="contain" nativeControls={false} onFirstFrameRender={() => setFirstFrame(true)} />
      {!firstFrame && play ? (
        <View style={s.spinner}>
          <ActivityIndicator color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { backgroundColor: t.colors.mediaBackdrop, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  hidden: { opacity: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: t.spacing.md },
  error: { padding: t.spacing.xxl, backgroundColor: t.colors.mediaBackdrop },
  spinner: { position: 'absolute', top: '46%', alignSelf: 'center' },
  playButton: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8, 94, 60, 0.92)' },
  playIcon: { marginLeft: 4 },
  hint: { maxWidth: 260, paddingHorizontal: t.spacing.md, paddingVertical: t.spacing.sm, borderRadius: t.radii.pill, backgroundColor: 'rgba(10, 27, 19, 0.62)' },
  rail: { position: 'absolute', right: t.layout.screenPadding, gap: t.spacing.md, alignItems: 'center' },
  info: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: t.layout.screenPadding,
    paddingTop: t.spacing.lg,
    gap: 3,
    backgroundColor: 'rgba(10, 27, 19, 0.55)',
  },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    maxWidth: '80%',
    paddingHorizontal: t.spacing.sm + 2,
    paddingVertical: 4,
    marginBottom: 4,
    borderRadius: t.radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  quiet: { opacity: 0.75 },
  cta: { marginTop: t.spacing.md },
}));
