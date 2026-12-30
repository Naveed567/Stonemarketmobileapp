import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { makeStyles } from '@/theme';
import { Icon, PriceText, Text } from '@/ui';

import { listingCount, rangeLabel, type PriceRange } from '../prices';

export interface StoneTileData {
  slug: string;
  name: string;
  count: number;
  range: PriceRange | null;
  coverUrl?: string | null;
}

/** One stone as a row: photo, name, how many listings, its per-sq-ft range → the stone's hub. */
export const StoneTile = memo(function StoneTile({ stone, onPress }: { stone: StoneTileData; onPress: (slug: string) => void }) {
  const s = useStyles();
  const range = rangeLabel(stone.range);
  const count = listingCount(stone.count);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${stone.name}, ${count}${range ? `, ${range}` : ''}`}
      onPress={() => onPress(stone.slug)}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
    >
      <View style={s.thumb}>
        {stone.coverUrl ? (
          <Image source={{ uri: stone.coverUrl }} style={s.image} contentFit="cover" transition={150} recyclingKey={stone.slug} accessibilityIgnoresInvertColors />
        ) : (
          <Icon name="layers-outline" size={22} color="subtle" />
        )}
      </View>
      <View style={s.texts}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {stone.name}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {count}
        </Text>
        {range ? <PriceText size="sm">{range}</PriceText> : null}
      </View>
      <Icon name="chevron-forward" size={16} color="muted" />
    </Pressable>
  );
});

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md - 2,
    borderRadius: t.radii.md + 2,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  pressed: { opacity: 0.85 },
  thumb: { width: 60, height: 60, borderRadius: t.radii.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  image: { width: '100%', height: '100%' },
  texts: { flex: 1, gap: 1 },
}));
