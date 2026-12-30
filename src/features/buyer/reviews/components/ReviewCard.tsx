import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { memo, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoViewer } from '@/features/buyer/kit';
import { makeStyles } from '@/theme';
import { Badge, Card, Divider, Icon, IconButton, Skeleton, Text } from '@/ui';

import { channelChip, clampBody } from '../model';
import type { PublicReview, ReviewMedia } from '../types';
import { Stars } from './Stars';

/**
 * One approved review: stars, title, text ("Read more" past 180 characters),
 * the buyer's photos (full-screen viewer) and video (plays in a full-screen
 * player — nothing streams until tapped), name · city, and the "Ordered on…"
 * chip for reviews that come from a verified order.
 */
export const ReviewCard = memo(function ReviewCard({ review }: { review: PublicReview }) {
  const s = useStyles();
  const [expanded, setExpanded] = useState(false);
  const [photoAt, setPhotoAt] = useState<number | null>(null);
  const [video, setVideo] = useState<ReviewMedia | null>(null);
  const chip = channelChip(review);
  const { text, clamped } = clampBody(review.body, expanded);
  const media = useMemo(() => review.media ?? [], [review.media]);
  const photos = useMemo(() => media.filter((m) => m.type === 'image' && !!m.url).map((m) => m.url), [media]);

  return (
    <Card style={s.card}>
      <Stars rating={review.rating} />
      {review.title ? <Text variant="bodyStrong">{review.title}</Text> : null}
      <Text color="muted">
        {text}
        {clamped ? (
          <Text variant="label" color="brand" accessibilityRole="button" accessibilityLabel="Read more of this review" onPress={() => setExpanded(true)}>
            {' '}
            Read more
          </Text>
        ) : null}
      </Text>

      {media.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.media}>
          {media.map((m) =>
            m.type === 'image' ? (
              <Pressable key={m.id} accessibilityRole="imagebutton" accessibilityLabel={`Photo from ${review.reviewerName}'s review. Open full screen`} onPress={() => setPhotoAt(Math.max(0, photos.indexOf(m.url)))}>
                <Image source={{ uri: m.url }} style={s.thumb} contentFit="cover" transition={150} recyclingKey={m.id} />
              </Pressable>
            ) : (
              <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`Play the video from ${review.reviewerName}'s review`} onPress={() => setVideo(m)} style={s.thumb}>
                {m.thumbnailUrl ? <Image source={{ uri: m.thumbnailUrl }} style={s.fill} contentFit="cover" transition={150} recyclingKey={m.id} /> : null}
                <View style={s.play}>
                  <Icon name="play" size={18} color="white" />
                </View>
              </Pressable>
            ),
          )}
        </ScrollView>
      ) : null}

      <Divider />
      <View style={s.footer}>
        <Text variant="label" numberOfLines={1} style={s.name}>
          {review.reviewerName}
          {review.reviewerCity ? (
            <Text variant="caption">
              {'  ·  '}
              {review.reviewerCity}
            </Text>
          ) : null}
        </Text>
        {chip ? <Badge label={chip} tone="brand" icon="checkmark-circle" /> : null}
      </View>

      <PhotoViewer visible={photoAt !== null} photos={photos} initialIndex={photoAt ?? 0} title={`${review.reviewerName}'s review`} onClose={() => setPhotoAt(null)} />
      {video ? <VideoModal media={video} onClose={() => setVideo(null)} /> : null}
    </Card>
  );
});

/** Full-screen player for a review's video: the MP4 rendition (as the site plays it), else the HLS playlist. */
function VideoModal({ media, onClose }: { media: ReviewMedia; onClose: () => void }) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(media.fallbackUrl || media.url, (p) => {
    p.loop = false;
    p.play();
  });
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.modal}>
        <VideoView player={player} style={s.fill} contentFit="contain" nativeControls />
        <IconButton icon="close" accessibilityLabel="Close video" variant="overlay" style={[s.close, { top: insets.top + 8 }]} onPress={onClose} />
      </View>
    </Modal>
  );
}

/** Placeholder with a review card's proportions. */
export function ReviewCardSkeleton() {
  const s = useStyles();
  return (
    <Card style={s.card}>
      <Skeleton width={96} height={14} />
      <Skeleton width="70%" height={15} />
      <Skeleton height={13} />
      <Skeleton width="85%" height={13} />
      <Skeleton width="40%" height={12} />
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: t.spacing.sm },
  media: { gap: t.spacing.sm, paddingVertical: 2 },
  thumb: { width: 84, height: 84, borderRadius: t.radii.sm, overflow: 'hidden', backgroundColor: t.colors.mediaBackdrop },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  play: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(10, 27, 19, 0.35)' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, flexWrap: 'wrap' },
  name: { flex: 1, minWidth: 120 },
  modal: { flex: 1, backgroundColor: t.colors.mediaBackdrop },
  close: { position: 'absolute', right: t.layout.screenPadding },
}));
