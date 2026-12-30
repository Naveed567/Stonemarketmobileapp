import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import type { PublicListing } from '@/features/listings/types';
import { makeStyles } from '@/theme';
import { Icon, Text } from '@/ui';

const Tile = memo(function Tile({ listing, onPress }: { listing: PublicListing; onPress: (listing: PublicListing) => void }) {
  const s = useStyles();
  const poster = listing.coverUrl ?? listing.media.find((m) => m.type === 'video')?.thumbnailUrl ?? null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Watch ${listing.stoneName} on video, ${listing.city}`}
      onPress={() => onPress(listing)}
      style={({ pressed }) => [s.tile, pressed && s.pressed]}
    >
      {poster ? <Image source={{ uri: poster }} style={s.image} contentFit="cover" transition={150} recyclingKey={listing.id} accessibilityIgnoresInvertColors /> : null}
      <View style={s.play}>
        <Icon name="play" size={20} color="white" />
      </View>
      <View style={s.caption}>
        <Text variant="caption" color="white" numberOfLines={1}>
          {listing.city}
        </Text>
      </View>
    </Pressable>
  );
});

/** Horizontal strip of the listings that have a video — each opens in the reels player at that listing. */
export function VideoStrip({ listings, onPress }: { listings: readonly PublicListing[]; onPress: (listing: PublicListing) => void }) {
  const s = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.content}>
      {listings.map((l) => (
        <Tile key={l.id} listing={l} onPress={onPress} />
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  bleed: { marginHorizontal: -t.layout.screenPadding },
  content: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.md },
  tile: { width: 132, aspectRatio: 9 / 14, borderRadius: t.radii.md + 2, overflow: 'hidden', backgroundColor: t.colors.mediaBackdrop },
  pressed: { opacity: 0.85 },
  image: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.92 },
  play: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 44,
    height: 44,
    marginTop: -22,
    marginLeft: -22,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10, 27, 19, 0.55)',
  },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: t.spacing.sm, paddingVertical: t.spacing.xs + 2, backgroundColor: 'rgba(10, 27, 19, 0.55)' },
}));
