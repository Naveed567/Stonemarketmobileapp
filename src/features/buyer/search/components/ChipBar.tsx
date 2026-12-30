import { Pressable, ScrollView, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { makeStyles } from '@/theme';
import { Chip, Icon, Text } from '@/ui';

import { SORT_LABELS, type ActiveChip, type ChipKey, type Sort } from '../search-model';
import { RemovableChip } from './RemovableChip';

export interface ChipBarProps {
  /** Stone scope only: the filter sheet and sorting. */
  showFilters: boolean;
  /** Blocks have no city. */
  showCity: boolean;
  city: string;
  sort: Sort;
  chips: readonly ActiveChip[];
  onFilters: () => void;
  onCity: () => void;
  onSort: () => void;
  onRemove: (key: ChipKey) => void;
  onClearAll: () => void;
}

/** Under the search box: Filters (with the count of active ones), city, sort, then every active filter as a removable chip. */
export function ChipBar({ showFilters, showCity, city, sort, chips, onFilters, onCity, onSort, onRemove, onClearAll }: ChipBarProps) {
  const s = useStyles();
  const removable = chips.filter((chip) => chip.key !== 'city');
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.row}>
      {showFilters ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={chips.length ? `Filters, ${chips.length} active` : 'Filters'}
          onPress={() => {
            haptic('selection');
            onFilters();
          }}
          hitSlop={4}
          style={({ pressed }) => [s.pill, chips.length > 0 && s.pillActive, pressed && s.pressed]}
        >
          <Icon name="options-outline" size={17} color={chips.length ? 'brand' : 'ink'} />
          <Text variant="label" color={chips.length ? 'brand' : 'ink'}>
            Filters
          </Text>
          {chips.length > 0 ? (
            <View style={s.badge}>
              <Text variant="caption" color="onBrand" style={s.badgeText} maxFontSizeMultiplier={1.2}>
                {chips.length}
              </Text>
            </View>
          ) : null}
        </Pressable>
      ) : null}
      {showCity ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`City: ${city || 'all cities'}. Change`}
          onPress={() => {
            haptic('selection');
            onCity();
          }}
          hitSlop={4}
          style={({ pressed }) => [s.pill, !!city && s.pillActive, pressed && s.pressed]}
        >
          <Icon name="location" size={15} color="brand" />
          <Text variant="label" color={city ? 'brand' : 'ink'} numberOfLines={1} style={s.city}>
            {city || 'All cities'}
          </Text>
          <Icon name="chevron-down" size={14} color="muted" />
        </Pressable>
      ) : null}
      {showFilters ? <Chip label={sort === 'relevance' ? 'Sort' : SORT_LABELS[sort]} icon="swap-vertical" selected={sort !== 'relevance'} onPress={onSort} /> : null}
      {removable.map((chip) => (
        <RemovableChip key={chip.key} label={chip.label} onRemove={() => onRemove(chip.key)} />
      ))}
      {chips.length > 1 ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear all filters" onPress={onClearAll} hitSlop={10} style={s.clear}>
          <Text variant="label" color="muted">
            Clear all
          </Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  row: { gap: t.spacing.sm, alignItems: 'center', paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.sm },
  pill: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: t.spacing.md + 2,
    borderRadius: t.radii.pill,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  pillActive: { borderColor: t.colors.brand, backgroundColor: t.colors.brandTint },
  pressed: { opacity: 0.8 },
  city: { maxWidth: 150 },
  badge: { minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.brand },
  badgeText: { fontFamily: t.fonts.bold, fontSize: 11, lineHeight: 14 },
  clear: { height: 44, justifyContent: 'center', paddingHorizontal: t.spacing.xs },
}));
