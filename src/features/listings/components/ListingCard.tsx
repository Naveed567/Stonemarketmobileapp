import { Image } from 'expo-image';
import { memo, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { SaveButton } from '@/features/buyer/saved/components/SaveButton';
import { makeStyles } from '@/theme';
import { Icon, PriceText, Skeleton, Text } from '@/ui';

import { formatListingPrice, hasVideo, isPriceOnRequest } from '../format';
import type { PublicListing } from '../types';

export interface ListingCardProps {
  listing: PublicListing;
  onPress: (listing: PublicListing) => void;
  /** Show the save heart on the photo (signed-in buyers toggle it; guests are asked to sign in). Off by default. */
  showSave?: boolean;
  /** With `showSave`: offer "Undo" after removing (the Saved tab, where the card disappears). */
  saveUndoable?: boolean;
  /** Any other control for the photo's top-right corner (replaces the heart). */
  action?: ReactNode;
}

/**
 * Feed card: cover photo (4:5, as on the web), stone name, price, city and
 * the "Verified" mark. Never shows who the seller is — every listing carries
 * only "Verified seller — <city>". `showSave` adds the heart (optional).
 */
export const ListingCard = memo(function ListingCard({ listing, onPress, showSave = false, saveUndoable = false, action }: ListingCardProps) {
  const s = useStyles();
  const price = formatListingPrice(listing);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${listing.stoneName}, ${price}, ${listing.city}. Verified seller.`}
      onPress={() => onPress(listing)}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
    >
      <View style={s.media}>
        {listing.coverUrl ? (
          <Image
            source={{ uri: listing.coverUrl }}
            style={s.image}
            contentFit="cover"
            transition={180}
            recyclingKey={listing.id}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <View style={s.noPhoto}>
            <Icon name="image-outline" size={28} color="subtle" />
          </View>
        )}
        {hasVideo(listing) ? (
          <View style={s.playBadge}>
            <Icon name="play" size={12} color="white" />
          </View>
        ) : null}
        {action || showSave ? <View style={s.action}>{action ?? <SaveButton listing={listing} variant="card" undoable={saveUndoable} />}</View> : null}
        <View style={s.verified}>
          <Icon name="shield-checkmark" size={12} color="brand" />
          <Text variant="caption" color="brand" style={s.verifiedText} maxFontSizeMultiplier={1.2}>
            Verified
          </Text>
        </View>
      </View>
      <View style={s.body}>
        <Text variant="label" numberOfLines={1} style={s.name}>
          {listing.stoneName}
        </Text>
        <PriceText size="sm" onRequest={isPriceOnRequest(listing)}>
          {price}
        </PriceText>
        <View style={s.cityRow}>
          <Icon name="location-outline" size={13} color="muted" />
          <Text variant="caption" numberOfLines={1} style={s.city}>
            {listing.city}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

/** Placeholder with the card's exact proportions. */
export function ListingCardSkeleton() {
  const s = useStyles();
  return (
    <View style={s.card}>
      <Skeleton height={undefined} radius={0} style={s.skeletonMedia} />
      <View style={s.body}>
        <Skeleton width="80%" height={14} />
        <Skeleton width="55%" height={14} />
        <Skeleton width="40%" height={12} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    flex: 1,
    backgroundColor: t.colors.surface,
    borderRadius: t.radii.md + 2,
    borderWidth: 1,
    borderColor: t.colors.line,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.88 },
  media: { aspectRatio: 4 / 5, backgroundColor: t.colors.surfaceAlt },
  skeletonMedia: { aspectRatio: 4 / 5, width: '100%' },
  image: { width: '100%', height: '100%' },
  noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  playBadge: {
    position: 'absolute',
    top: t.spacing.sm,
    left: t.spacing.sm,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10, 27, 19, 0.62)',
  },
  action: { position: 'absolute', top: t.spacing.sm, right: t.spacing.sm },
  verified: {
    position: 'absolute',
    left: t.spacing.sm,
    bottom: t.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: t.radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
  },
  verifiedText: { fontFamily: t.fonts.semibold, fontSize: 11, lineHeight: 14 },
  body: { padding: t.spacing.md - 2, gap: 3 },
  name: { fontSize: 14, lineHeight: 19 },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
  city: { flex: 1 },
}));
