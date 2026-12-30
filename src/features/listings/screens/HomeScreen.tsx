import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { configKeys, useVisibleVerticals } from '@/config/hooks';
import { MORE_DOORS, TOOL_DOORS, sectionDoors, type Door } from '@/features/buyer/catalogue/doors';
import { catalogKeys, useStoneCategoryChips } from '@/features/catalog/api';
import { NotificationBell } from '@/features/notifications';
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
 * Buyer Home: hero search, doors to the category browser / rate list /
 * calculator and to every section that is open (chrome rule:
 * `useVisibleVerticals()`), stone category chips from the catalogue and the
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
  const sections = [...MORE_DOORS, ...sectionDoors(useVisibleVerticals())];
  const openDoor = (door: Door) => router.push(href(door.path));

  const filters = { city, node };
  const total = useListingFeed(filters).data?.pages[0]?.total;

  const refreshExtras = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: catalogKeys.tree }),
        queryClient.invalidateQueries({ queryKey: listingKeys.cities }),
        queryClient.invalidateQueries({ queryKey: configKeys.liveVerticals }),
      ]),
    [queryClient],
  );

  const header = (
    <View>
      <View style={s.topBar}>
        <Image source={LOGO} style={s.logo} contentFit="contain" accessibilityLabel="StoneMarket" />
        <View style={s.topActions}>
          <CityPicker />
          {user ? <NotificationBell role="buyer" /> : null}
        </View>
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

      <View style={s.tools}>
        {TOOL_DOORS.map((door) => (
          <Pressable
            key={door.key}
            accessibilityRole="button"
            accessibilityLabel={door.caption ? `${door.label}, ${door.caption}` : door.label}
            onPress={() => openDoor(door)}
            style={({ pressed }) => [s.tool, pressed && s.doorPressed]}
          >
            <View style={s.doorIcon}>
              <Icon name={door.icon} size={20} color="brand" />
            </View>
            <Text variant="label" numberOfLines={1}>
              {door.label}
            </Text>
            {door.caption ? (
              <Text variant="caption" numberOfLines={1}>
                {door.caption}
              </Text>
            ) : null}
          </Pressable>
        ))}
      </View>

      {sections.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sections} accessibilityLabel="More on StoneMarket">
          {sections.map((door) => (
            <Pressable key={door.key} accessibilityRole="button" accessibilityLabel={door.label} onPress={() => openDoor(door)} style={({ pressed }) => [s.section, pressed && s.doorPressed]}>
              <View style={[s.doorIcon, s.sectionIcon]}>
                <Icon name={door.icon} size={20} color="brand" />
              </View>
              <Text variant="label" numberOfLines={1}>
                {door.label}
              </Text>
              <Icon name="chevron-forward" size={14} color="subtle" />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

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
  topActions: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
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
  tools: { flexDirection: 'row', gap: t.spacing.sm, paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.lg },
  tool: {
    flex: 1,
    minHeight: 96,
    gap: 2,
    padding: t.spacing.md,
    borderRadius: t.radii.md + 2,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  doorIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.brandTint, marginBottom: t.spacing.xs },
  sectionIcon: { marginBottom: 0 },
  doorPressed: { opacity: 0.8 },
  sections: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.md, gap: t.spacing.sm },
  section: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingLeft: t.spacing.sm,
    paddingRight: t.spacing.md,
    borderRadius: t.radii.pill,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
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
