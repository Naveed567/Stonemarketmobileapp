import { Fragment } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { makeStyles } from '@/theme';
import { Icon, Text, type IconName } from '@/ui';

import { useSearchSuggest } from '../api';
import { useDebounced } from '../hooks';
import { useRecentSearches } from '../recent-store';
import { MIN_SUGGEST_LENGTH, suggestGroups, type SuggestRowKind } from '../suggest-rows';

const KIND_ICON: Record<SuggestRowKind, IconName> = {
  stone: 'search-outline',
  brand: 'pricetag-outline',
  category: 'layers-outline',
  recent: 'time-outline',
  trending: 'trending-up-outline',
  popular: 'flame-outline',
};

function Row({ icon, label, sub, tone = 'ink', onPress, accessibilityLabel }: { icon: IconName; label: string; sub?: string; tone?: 'ink' | 'brand'; onPress: () => void; accessibilityLabel: string }) {
  const s = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [s.row, pressed && s.pressed]}>
      <Icon name={icon} size={18} color={tone === 'brand' ? 'brand' : 'muted'} />
      <View style={s.rowText}>
        <Text variant={tone === 'brand' ? 'bodyStrong' : 'body'} color={tone} numberOfLines={1}>
          {label}
        </Text>
        {sub ? (
          <Text variant="caption" numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      <Icon name="arrow-up" size={16} color="subtle" style={s.fill} />
    </Pressable>
  );
}

export interface SuggestPanelProps {
  /** What is in the search box right now. */
  text: string;
  /** The city the search runs in ('' = everywhere). */
  city: string;
  /** Stone names, trending and popular are for the stone scope only. */
  suggest: boolean;
  onPick: (term: string) => void;
  /** "Search “x” in all cities" — the way out while a city is set. */
  onAllCities: (term: string) => void;
}

/**
 * Covers the results while the search box has focus: the way out of the city,
 * suggestions with their stock line (`GET /api/recommend/suggest`, from two
 * letters), the buyer's recent searches (this device only) and — in an empty
 * box — trending searches and popular stones near the buyer.
 */
export function SuggestPanel({ text, city, suggest, onPick, onAllCities }: SuggestPanelProps) {
  const s = useStyles();
  const typed = text.trim();
  const debounced = useDebounced(typed, 200);
  const settled = debounced.length >= MIN_SUGGEST_LENGTH === typed.length >= MIN_SUGGEST_LENGTH;
  const answer = useSearchSuggest(debounced, city, suggest).data;
  const terms = useRecentSearches((state) => state.terms);
  const clear = useRecentSearches((state) => state.clear);
  // While the box moves between "empty" and "typed", the previous answer is of the other kind — show none of it.
  const groups = suggestGroups({ typed, city, recents: terms, data: settled ? answer : null, suggest });
  const escape = !!city && typed.length >= MIN_SUGGEST_LENGTH;

  return (
    <View style={s.panel}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="none" showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
        {escape ? <Row icon="location-outline" tone="brand" label={`Search “${typed}” in all cities`} accessibilityLabel={`Search ${typed} in all cities`} onPress={() => onAllCities(typed)} /> : null}
        {groups.map((group) => (
          <Fragment key={group.key}>
            {group.title ? (
              <View style={s.head}>
                <Text variant="overline">{group.title}</Text>
                {group.key === 'recent' ? (
                  <Pressable accessibilityRole="button" accessibilityLabel="Clear recent searches" onPress={clear} hitSlop={12} style={s.clear}>
                    <Text variant="label" color="brand">
                      Clear
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            {group.rows.map((row) => (
              <Row
                key={`${row.kind}-${row.label}`}
                icon={KIND_ICON[row.kind]}
                label={row.label}
                sub={row.sub}
                accessibilityLabel={[row.kind === 'recent' ? `Search ${row.label} again` : `Search ${row.label}`, row.sub].filter(Boolean).join(', ')}
                onPress={() => onPick(row.label)}
              />
            ))}
          </Fragment>
        ))}
        {!escape && groups.length === 0 ? (
          <Text color="muted" style={s.hint}>
            {typed.length >= MIN_SUGGEST_LENGTH ? 'Press search to see the results.' : suggest ? 'Type a stone name — marble, granite, onyx, Ziarat White…' : 'Type what you are looking for.'}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  panel: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.colors.page },
  content: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.xxxl },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, paddingVertical: t.spacing.xs, borderBottomWidth: 1, borderBottomColor: t.colors.line },
  pressed: { opacity: 0.7 },
  rowText: { flex: 1 },
  fill: { transform: [{ rotate: '-45deg' }] },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: t.spacing.lg, minHeight: 44 },
  clear: { minHeight: 44, justifyContent: 'center' },
  hint: { paddingTop: t.spacing.xl },
}));
