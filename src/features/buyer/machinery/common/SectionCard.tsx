import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { makeStyles } from '@/theme';
import { Icon, PriceText, Skeleton, Text } from '@/ui';

export interface SectionCardProps {
  id: string;
  coverUrl: string | null;
  video?: boolean;
  /** Small label over the title ("Bridge saw", "Grade A", "Diamond blade"). */
  badge?: string | null;
  title: string;
  /** Up to two quiet lines under the title; empty ones are skipped. */
  lines?: readonly (string | null | undefined)[];
  price: string;
  priceOnRequest?: boolean;
  /** Last line with a pin ("Lahore 🇵🇰"). */
  place?: string | null;
  /** `grid` = a cell of the 2-column feed, `row` = a full-width row (thumb left, text right). */
  layout?: 'grid' | 'row';
  onPress: (id: string) => void;
}

/**
 * The feed card of machinery, blocks and supplies. Never carries who the
 * seller is — the API sends none of it for cards.
 */
export const SectionCard = memo(function SectionCard({ id, coverUrl, video, badge, title, lines, price, priceOnRequest, place, layout = 'grid', onPress }: SectionCardProps) {
  const s = useStyles();
  const row = layout === 'row';
  const shown = (lines ?? []).filter((l): l is string => !!l && l.trim() !== '');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[badge, title, ...shown, price, place].filter(Boolean).join(', ')}
      onPress={() => onPress(id)}
      style={({ pressed }) => [s.card, row && s.cardRow, pressed && s.pressed]}
    >
      <View style={row ? s.thumb : s.media}>
        {coverUrl ? (
          <Image source={{ uri: coverUrl }} style={s.image} contentFit="cover" transition={180} recyclingKey={id} accessibilityIgnoresInvertColors />
        ) : (
          <View style={s.noPhoto}>
            <Icon name="image-outline" size={26} color="subtle" />
          </View>
        )}
        {video ? (
          <View style={s.playBadge}>
            <Icon name="play" size={12} color="white" />
          </View>
        ) : null}
      </View>
      <View style={[s.body, row && s.bodyRow]}>
        {badge ? (
          <Text variant="overline" color="brand" numberOfLines={1}>
            {badge}
          </Text>
        ) : null}
        <Text variant="label" numberOfLines={row ? 1 : 2} style={s.title}>
          {title}
        </Text>
        {shown.map((line) => (
          <Text key={line} variant="caption" numberOfLines={1}>
            {line}
          </Text>
        ))}
        <PriceText size="sm" onRequest={priceOnRequest}>
          {price}
        </PriceText>
        {place ? (
          <View style={s.placeRow}>
            <Icon name="location-outline" size={13} color="muted" />
            <Text variant="caption" numberOfLines={1} style={s.flex}>
              {place}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
});

/** Placeholder with the card's proportions. */
export function SectionCardSkeleton({ layout = 'grid' }: { layout?: 'grid' | 'row' }) {
  const s = useStyles();
  const row = layout === 'row';
  return (
    <View style={[s.card, row && s.cardRow]}>
      <Skeleton height={undefined} radius={0} style={row ? s.thumb : s.skeletonMedia} />
      <View style={[s.body, row && s.bodyRow]}>
        <Skeleton width="40%" height={11} />
        <Skeleton width="85%" height={14} />
        <Skeleton width="60%" height={12} />
        <Skeleton width="45%" height={14} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  card: { flex: 1, backgroundColor: t.colors.surface, borderRadius: t.radii.md + 2, borderWidth: 1, borderColor: t.colors.line, overflow: 'hidden' },
  cardRow: { flexDirection: 'row', alignItems: 'stretch', minHeight: 112 },
  pressed: { opacity: 0.88 },
  media: { aspectRatio: 4 / 3, backgroundColor: t.colors.surfaceAlt },
  skeletonMedia: { aspectRatio: 4 / 3, width: '100%' },
  thumb: { width: 124, backgroundColor: t.colors.surfaceAlt },
  image: { width: '100%', height: '100%' },
  noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  playBadge: {
    position: 'absolute',
    top: t.spacing.sm,
    right: t.spacing.sm,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10, 27, 19, 0.62)',
  },
  body: { padding: t.spacing.md - 2, gap: 3 },
  bodyRow: { flex: 1, padding: t.spacing.md, justifyContent: 'center' },
  title: { fontSize: 14, lineHeight: 19 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
}));
