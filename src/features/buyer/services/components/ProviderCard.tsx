import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { makeStyles } from '@/theme';
import { Avatar, Icon, Skeleton, Text } from '@/ui';

import { availabilityLabel, providerSubline, ratingText, specialityLabels } from '../model';
import type { ProviderCard as Provider } from '../types';

/**
 * Provider card of the services feeds — photo, name, Verified tick, cities,
 * top specialities, rate, rating, availability and up to three portfolio
 * thumbnails. Never a phone: booking goes through StoneMarket.
 */
export const ProviderCard = memo(function ProviderCard({ provider: p, onPress }: { provider: Provider; onPress: (provider: Provider) => void }) {
  const s = useStyles();
  const specialities = specialityLabels(p, 3).join(' · ');
  const availability = availabilityLabel(p.availability);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[p.displayName, p.verified ? 'verified by StoneMarket' : null, providerSubline(p, false), p.cities.join(', '), specialities, p.rateLabel, ratingText(p), availability].filter(Boolean).join(', ')}
      accessibilityHint="Opens the provider"
      onPress={() => onPress(p)}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
    >
      <View style={s.top}>
        <Avatar name={p.displayName} uri={p.photoUrl} size={56} />
        <View style={s.flex}>
          <View style={s.nameRow}>
            <Text variant="bodyStrong" numberOfLines={1} style={s.name}>
              {p.displayName}
            </Text>
            {p.verified ? <Icon name="shield-checkmark" size={16} color="brand" /> : null}
          </View>
          <Text variant="caption" numberOfLines={1}>
            {providerSubline(p, false)}
          </Text>
          {p.cities.length ? (
            <View style={s.line}>
              <Icon name="location-outline" size={13} color="muted" />
              <Text variant="caption" numberOfLines={1} style={s.flex}>
                {p.cities.join(', ')}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      {specialities ? (
        <Text variant="caption" color="ink" numberOfLines={1}>
          {specialities}
        </Text>
      ) : null}
      <View style={s.facts}>
        <Text variant="label" color="brand">
          {p.rateLabel}
        </Text>
        <View style={s.line}>
          {p.ratingAvg ? <Icon name="star" size={13} color="warning" /> : null}
          <Text variant="caption" color={p.ratingAvg ? 'ink' : 'subtle'}>
            {ratingText(p, true)}
          </Text>
        </View>
        {availability ? (
          <Text variant="caption" color={p.availability === 'available' ? 'brand' : 'muted'}>
            {availability}
          </Text>
        ) : null}
      </View>
      {p.thumbnails.length ? (
        <View style={s.thumbs}>
          {p.thumbnails.slice(0, 3).map((uri, i) => (
            <Image key={`${uri}:${i}`} source={{ uri }} style={s.thumb} contentFit="cover" transition={160} recyclingKey={`${p.id}:${i}`} accessibilityIgnoresInvertColors />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
});

/** Placeholder with the card's proportions. */
export function ProviderCardSkeleton() {
  const s = useStyles();
  return (
    <View style={s.card}>
      <View style={s.top}>
        <Skeleton width={56} height={56} radius={28} />
        <View style={[s.flex, s.skeletonText]}>
          <Skeleton width="60%" height={15} />
          <Skeleton width="45%" height={12} />
          <Skeleton width="35%" height={12} />
        </View>
      </View>
      <Skeleton width="70%" height={12} />
      <Skeleton height={64} radius={10} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  card: { gap: t.spacing.sm, padding: t.spacing.md + 2, borderRadius: t.radii.card, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface },
  pressed: { opacity: 0.88 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.spacing.md, rowGap: 2 },
  thumbs: { flexDirection: 'row', gap: 6, marginTop: 2 },
  thumb: { flex: 1, aspectRatio: 4 / 3, borderRadius: t.radii.sm, backgroundColor: t.colors.surfaceAlt },
  skeletonText: { gap: 6, paddingTop: 4 },
}));
