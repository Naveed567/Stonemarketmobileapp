import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { FURNITURE_CATEGORY_SINGULAR } from '@shared/furniture-schema';

import { makeStyles } from '@/theme';
import { Icon, PriceText, Skeleton, Text } from '@/ui';

import { furniturePrice, hasVideo, isPriceOnRequest, stockLine, stoneLine } from '../model';
import type { PublicFurniture } from '../types';

export interface FurnitureCardProps {
  piece: PublicFurniture;
  onPress: (piece: PublicFurniture) => void;
}

/**
 * Grid card of a furniture piece: cover (4:5), what it is, title, the stone
 * ("· Imported" when it is — never a country), price per piece, city and
 * availability. No seller on the card.
 */
export const FurnitureCard = memo(function FurnitureCard({ piece, onPress }: FurnitureCardProps) {
  const s = useStyles();
  const price = furniturePrice(piece);
  const kind = FURNITURE_CATEGORY_SINGULAR[piece.category] ?? 'Decor piece';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${piece.title}, ${kind}, ${stoneLine(piece)}, ${price}, ${piece.city}, ${stockLine(piece)}`}
      onPress={() => onPress(piece)}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
    >
      <View style={s.media}>
        {piece.coverUrl ? (
          <Image source={{ uri: piece.coverUrl }} style={s.image} contentFit="cover" transition={180} recyclingKey={piece.id} accessibilityIgnoresInvertColors />
        ) : (
          <View style={s.noPhoto}>
            <Icon name="image-outline" size={28} color="subtle" />
          </View>
        )}
        {hasVideo(piece) ? (
          <View style={s.playBadge}>
            <Icon name="play" size={12} color="white" />
          </View>
        ) : null}
      </View>
      <View style={s.body}>
        <Text variant="overline" color="brand" numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {kind}
        </Text>
        <Text variant="label" numberOfLines={1} style={s.title}>
          {piece.title}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {stoneLine(piece)}
        </Text>
        <PriceText size="sm" onRequest={isPriceOnRequest(piece)}>
          {price}
        </PriceText>
        <View style={s.cityRow}>
          <Icon name="location-outline" size={13} color="muted" />
          <Text variant="caption" numberOfLines={1} style={s.city}>
            {piece.city} · {stockLine(piece)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

/** Placeholder with the card's proportions. */
export function FurnitureCardSkeleton() {
  const s = useStyles();
  return (
    <View style={s.card}>
      <Skeleton height={undefined} radius={0} style={s.skeletonMedia} />
      <View style={s.body}>
        <Skeleton width="45%" height={10} />
        <Skeleton width="85%" height={14} />
        <Skeleton width="60%" height={14} />
        <Skeleton width="40%" height={12} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: { flex: 1, backgroundColor: t.colors.surface, borderRadius: t.radii.md + 2, borderWidth: 1, borderColor: t.colors.line, overflow: 'hidden' },
  pressed: { opacity: 0.88 },
  media: { aspectRatio: 4 / 5, backgroundColor: t.colors.surfaceAlt },
  skeletonMedia: { aspectRatio: 4 / 5, width: '100%' },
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
  title: { fontSize: 14, lineHeight: 19 },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
  city: { flex: 1 },
}));
