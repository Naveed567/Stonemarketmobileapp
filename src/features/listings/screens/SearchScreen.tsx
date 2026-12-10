import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { nodeBySlug } from '@shared/catalog-schema';

import { makeStyles } from '@/theme';
import { Chip, IconButton, Input, PickerSheet, Screen, Text } from '@/ui';

import { useListingFeed } from '../api';
import { useCityStore } from '../city-store';
import { CityPicker } from '../components/CityPicker';
import { ListingGrid } from '../components/ListingGrid';
import type { ListingSort } from '../types';

const SORTS: readonly { value: ListingSort; label: string }[] = [
  { value: 'relevance', label: 'Best match' },
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
];

const useDebounced = <T,>(value: T, ms: number): T => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
};

/**
 * Buyer Search — keyword, city and sort over the stone feed
 * (`GET /api/listings/search`, the web's /search endpoint). The full filter
 * sheet (product type, finish, colour, price), suggestions and the other
 * sections' scopes arrive in M2. Accepts `?q=` and `?node=` (deep links).
 */
export function SearchScreen() {
  const s = useStyles();
  const params = useLocalSearchParams<{ q?: string; node?: string }>();
  const [text, setText] = useState(typeof params.q === 'string' ? params.q : '');
  const [node, setNode] = useState<string | null>(typeof params.node === 'string' ? params.node : null);
  const [sort, setSort] = useState<ListingSort>('relevance');
  const [sortOpen, setSortOpen] = useState(false);
  const city = useCityStore((state) => state.city);
  const setCity = useCityStore((state) => state.setCity);

  // A deep link can change the params while the tab stays mounted: adopt them when they change
  // (state adjusted during render — https://react.dev/learn/you-might-not-need-an-effect).
  const [seen, setSeen] = useState({ q: params.q, node: params.node });
  if (seen.q !== params.q || seen.node !== params.node) {
    setSeen({ q: params.q, node: params.node });
    if (typeof params.q === 'string') setText(params.q);
    if (typeof params.node === 'string') setNode(params.node);
  }

  const q = useDebounced(text.trim(), 350);
  const filters = { q, city, node, sort };
  const first = useListingFeed(filters).data?.pages[0];
  const nodeLabel = node ? (nodeBySlug(node)?.label ?? null) : null;

  const header = (
    <View style={s.resultsHead}>
      <Text variant="label" color="muted">
        {first ? `${first.total} ${first.total === 1 ? 'listing' : 'listings'}${first.approximate ? ' — closest matches' : ''}` : ' '}
      </Text>
    </View>
  );

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={
        <View style={s.header}>
          <Input
            placeholder="Search marble, granite, onyx…"
            icon="search"
            value={text}
            onChangeText={setText}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel="Search listings"
            right={text ? <IconButton icon="close-circle" accessibilityLabel="Clear search" color="subtle" onPress={() => setText('')} style={s.clear} /> : null}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
            <CityPicker />
            <Chip label={SORTS.find((o) => o.value === sort)?.label ?? 'Sort'} icon="swap-vertical" selected={sort !== 'relevance'} onPress={() => setSortOpen(true)} />
            {nodeLabel ? <Chip label={nodeLabel} icon="close" selected onPress={() => setNode(null)} /> : null}
          </ScrollView>
        </View>
      }
    >
      <ListingGrid
        filters={filters}
        header={header}
        emptyTitle={q ? `Nothing found for “${q}”` : 'No listings found'}
        emptyMessage={city ? `No match in ${city}. Sellers in other cities may have it.` : 'Check the spelling or try a broader word, like “marble”.'}
        emptyActionLabel={city ? 'Search all cities' : undefined}
        onEmptyAction={city ? () => setCity(null) : undefined}
      />
      <PickerSheet
        visible={sortOpen}
        title="Sort by"
        options={SORTS}
        value={sort}
        searchable={false}
        onClose={() => setSortOpen(false)}
        onChange={(value) => {
          setSortOpen(false);
          setSort(value);
        }}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  header: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.md, gap: t.spacing.md },
  clear: { marginRight: -10 },
  filters: { gap: t.spacing.sm, alignItems: 'center', paddingBottom: t.spacing.sm },
  resultsHead: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md, paddingTop: t.spacing.xs },
}));
