import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { catalogKeys, useStoneCategoryChips } from '@/features/catalog/api';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { firstNameOf, useMe } from '@/session';
import { makeStyles } from '@/theme';
import { Chip, Icon, Screen, Text } from '@/ui';

import { listingKeys, useListingFeed } from '../api';
import { useCityStore } from '../city-store';
import { CityPicker } from '../components/CityPicker';
import { ListingGrid } from '../components/ListingGrid';

const LOGO = require('@assets/images/logo-horizontal.png');

/**
 * Buyer Home: hero search, stone category chips from the catalogue and the
 * live stone feed (infinite scroll, pull to refresh). Open to guests.
 */
export function HomeScreen() {
  const s = useStyles();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useMe('buyer');
  const city = useCityStore((state) => state.city);
  const setCity = useCityStore((state) => state.setCity);
  const chips = useStoneCategoryChips();
  const [node, setNode] = useState<string | null>(null);
  const selected = chips.find((c) => c.slug === node) ?? null;

  const filters = { city, node };
  const total = useListingFeed(filters).data?.pages[0]?.total;

  const refreshExtras = useCallback(
    () => Promise.all([queryClient.invalidateQueries({ queryKey: catalogKeys.tree }), queryClient.invalidateQueries({ queryKey: listingKeys.cities })]),
    [queryClient],
  );

  const header = (
    <View>
      <View style={s.topBar}>
        <Image source={LOGO} style={s.logo} contentFit="contain" accessibilityLabel="StoneMarket" />
        <CityPicker />
      </View>

      <View style={s.hero}>
        <Text variant="display">{user ? `Hello, ${firstNameOf(user.name)}` : 'Find your stone'}</Text>
        <Text color="muted">Prices and real video from verified sellers across Pakistan.</Text>
        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Search marble, granite, onyx and more"
          onPress={() => router.push(href(appRoutes.search()))}
          style={({ pressed }) => [s.search, pressed && s.searchPressed]}
        >
          <Icon name="search" size={20} color="brand" />
          <Text color="subtle" numberOfLines={1} style={s.searchText}>
            Search marble, granite, onyx…
          </Text>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} accessibilityRole="tablist" accessibilityLabel="Stone categories">
        <Chip label="All stone" selected={!node} onPress={() => setNode(null)} />
        {chips.map((chip) => (
          <Chip key={chip.key} label={chip.label} count={chip.count} selected={chip.slug === node} onPress={() => setNode(chip.slug === node ? null : chip.slug)} />
        ))}
      </ScrollView>

      <View style={s.sectionHead}>
        <Text variant="heading" style={s.sectionTitle} numberOfLines={1}>
          {selected ? selected.label : 'Latest listings'}
          {city ? ` in ${city}` : ''}
        </Text>
        {typeof total === 'number' && total > 0 ? <Text variant="caption">{total} live</Text> : null}
      </View>
    </View>
  );

  return (
    <Screen mode="fixed" edges={['top']}>
      <ListingGrid
        filters={filters}
        header={header}
        onRefreshExtra={refreshExtras}
        emptyTitle={selected ? `No ${selected.label.toLowerCase()} listed${city ? ` in ${city}` : ''} yet` : `Nothing listed${city ? ` in ${city}` : ''} yet`}
        emptyMessage={city ? 'Sellers in other cities may have it.' : 'Try another category.'}
        emptyActionLabel={city ? 'Show all cities' : node ? 'Show all stone' : undefined}
        onEmptyAction={city ? () => setCity(null) : node ? () => setNode(null) : undefined}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
    paddingHorizontal: t.layout.screenPadding,
    paddingTop: t.spacing.sm,
  },
  logo: { width: 148, height: 36 },
  hero: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.xl, gap: t.spacing.xs + 2 },
  search: {
    marginTop: t.spacing.md,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.xl,
    borderRadius: t.radii.search,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
    ...t.shadows.card,
  },
  searchPressed: { borderColor: t.colors.brand },
  searchText: { flex: 1, fontFamily: t.fonts.medium },
  chips: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.lg, paddingBottom: t.spacing.xs, gap: t.spacing.sm },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: t.spacing.md,
    paddingHorizontal: t.layout.screenPadding,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.md,
  },
  sectionTitle: { flex: 1 },
}));
