import { Pressable, View } from 'react-native';

import { makeStyles } from '@/theme';
import { Card, Divider, Icon, Text } from '@/ui';

import { formatRs, listingCount } from '../prices';
import type { CityPriceRow } from '../types';

const rate = (row: CityPriceRow): string => (row.min == null || row.max == null ? 'On request' : `${formatRs({ min: row.min, max: row.max })}/sq ft`);

/**
 * "Price by city" of a stone: listings and the per-sq-ft range per base city.
 * Every row opens that stone in that city.
 */
export function PriceByCity({ stoneName, rows, onOpenCity }: { stoneName: string; rows: readonly CityPriceRow[]; onOpenCity: (city: string) => void }) {
  const s = useStyles();
  if (!rows.length) return null;
  return (
    <View style={s.root}>
      <Card padded={false}>
        {rows.map((row, i) => (
          <View key={row.city}>
            {i > 0 ? <Divider /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${stoneName} in ${row.city}: ${listingCount(row.count)}, ${rate(row)}`}
              onPress={() => onOpenCity(row.city)}
              style={({ pressed }) => [s.row, pressed && s.pressed]}
            >
              <View style={s.left}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {row.city}
                </Text>
                <Text variant="caption">{listingCount(row.count)}</Text>
              </View>
              <Text variant="bodyStrong" color="brand" numberOfLines={1} style={s.rate}>
                {rate(row)}
              </Text>
              <Icon name="chevron-forward" size={16} color="muted" />
            </Pressable>
          </View>
        ))}
      </Card>
      <Text variant="caption">Supply-only seller rates, ex-factory, from live listings. Rates are reconfirmed with the seller before you pay anything.</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, minHeight: 56, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.sm + 2 },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  left: { flex: 1, gap: 1 },
  rate: { flexShrink: 1, textAlign: 'right' },
}));
