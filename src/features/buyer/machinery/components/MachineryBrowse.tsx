import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { MACHINERY_CATEGORY_LABELS, type MachineryCategory } from '@shared/machinery-schema';

import { FeedList, StackHeader, useFeedItems } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Button, Card, Chip, IconButton, Input, Screen, Sheet, Text } from '@/ui';

import { useMachineryFeed, useMachinerySitemap } from '../api';
import { MACHINERY_HOW_IT_WORKS, machineryCategoryTiles, machineryCities, machineryCountText, machinerySlug } from '../browse';
import { hasVideo } from '../common/media';
import { FilterBar, HowItWorks, LandingIntro, NoMatches, SectionEmpty } from '../common/parts';
import { SectionCard, SectionCardSkeleton } from '../common/SectionCard';
import { citySlug } from '../common/slug';
import { useRouteFilters } from '../common/useRouteFilters';
import {
  MACHINERY_FILTER_KEYS,
  hasMachineryFilters,
  machineryFilterChips,
  machineryFilterCount,
  parseMachineryFilters,
  withoutMachineryFilter,
  type MachineryFilters,
} from '../filters';
import { machineryConditionLine, machineryKind, machineryPlace, machineryPrice, machineryPriceOnRequest } from '../format';
import type { MachineryFeed, PublicMachinery } from '../types';
import { MachineryFilterSheet } from './MachineryFilterSheet';

export interface MachineryBrowseProps {
  title: string;
  /** One or two lines above the grid (what this page is). */
  intro: string;
  /** Category page / category × city page: the feed is fixed to it. */
  category?: MachineryCategory;
  /** Category × city page: the city NAME (from the live facets). The site's city page has no filters. */
  cityName?: string;
}

const pickListings = (page: MachineryFeed) => page.listings;
const keyOf = (m: PublicMachinery) => m.id;
const SEARCH_DELAY_MS = 450;
const NO_FILTERS: MachineryFilters = {};

/**
 * The machinery feed behind /machinery, /machinery/<category> and
 * /machinery/<category>/<city>: search, quick condition chips, the filter
 * sheet (type · condition · seller location · price in one currency), a
 * two-column grid with infinite scroll. The API has ONE order (PKR listings
 * first, then newest) — there is no sort.
 */
export function MachineryBrowse({ title, intro, category, cityName }: MachineryBrowseProps) {
  const s = useStyles();
  const router = useRouter();
  const filterable = !cityName;
  const [routeFilters, setRouteFilters] = useRouteFilters(MACHINERY_FILTER_KEYS, parseMachineryFilters);
  const filters = filterable ? routeFilters : NO_FILTERS;
  const [searchText, setSearchText] = useState(filters.q ?? '');
  const [sheet, setSheet] = useState<'filters' | 'how' | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scope = useMemo(() => ({ category: category ?? null, city: cityName ?? null }), [category, cityName]);
  const feed = useMachineryFeed(filters, scope);
  const sitemap = useMachinerySitemap();
  const items = useFeedItems(feed.data, pickListings, keyOf);
  const total = feed.data?.pages[0]?.total ?? 0;
  const filtered = hasMachineryFilters(filters);

  const applySearch = (text: string) => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    const q = text.trim();
    if ((filters.q ?? '') === q) return;
    const next = { ...filters };
    if (q) next.q = q;
    else delete next.q;
    setRouteFilters(next);
  };
  const onSearchText = (text: string) => {
    setSearchText(text);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => applySearch(text), SEARCH_DELAY_MS);
  };
  const clearFilters = () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    setSearchText('');
    setRouteFilters({});
  };
  const toggleCondition = (condition: 'new' | 'used') => {
    const next = { ...filters };
    if (filters.condition === condition) delete next.condition;
    else next.condition = condition;
    setRouteFilters(next);
  };

  const openMachine = useCallback((id: string) => {
    const machine = items.find((m) => m.id === id);
    router.push(href(appRoutes.machinery(machine ? machinerySlug(machine) : id)));
  }, [items, router]);
  const openWanted = () => router.push(href(appRoutes.machineryWanted));
  const { refetch: refetchSitemap } = sitemap;
  const refreshExtra = useCallback(() => refetchSitemap(), [refetchSitemap]);

  const tiles = useMemo(() => (category ? [] : machineryCategoryTiles(sitemap.data)), [category, sitemap.data]);
  const cityLinks = useMemo(() => (category && !cityName ? machineryCities(sitemap.data, category) : []), [category, cityName, sitemap.data]);
  const chips = machineryFilterChips(filters);

  const header = (
    <View style={s.listHeader}>
      {category ? <Text color="muted">{intro}</Text> : <LandingIntro icon="construct-outline" overline="Machinery" title="Stone Machinery" text={intro} assurance="Every deal handled by StoneMarket." />}
      {tiles.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.tiles}>
          {tiles.map((tile) => (
            <Card key={tile.category} style={s.tile} accessibilityLabel={`${tile.label}, ${tile.count} listed`} onPress={() => router.push(href(appRoutes.machinery(tile.category)))}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {tile.label}
              </Text>
              <Text variant="caption" numberOfLines={2} style={s.tileSub}>
                {tile.subhead}
              </Text>
              <Text variant="label" color="brand">
                {tile.count} listed
              </Text>
            </Card>
          ))}
        </ScrollView>
      ) : null}
      {category && cityLinks.length ? (
        <View style={s.chipBlock}>
          <Text variant="overline">{MACHINERY_CATEGORY_LABELS[category]} by city</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips}>
            {cityLinks.map((city) => (
              <Chip key={city} label={city} icon="location-outline" onPress={() => router.push(href(appRoutes.machinery(category, citySlug(city))))} />
            ))}
          </ScrollView>
        </View>
      ) : null}
      {feed.isSuccess && items.length ? <Text variant="subheading">{machineryCountText(total, filtered, !!category)}</Text> : null}
    </View>
  );

  const empty = (
    <View style={s.empty}>
      {filtered ? (
        <NoMatches text="No machines match these filters." onClear={clearFilters} />
      ) : category ? (
        <Card style={s.emptyCard}>
          <Text align="center">{cityName ? `No ${MACHINERY_CATEGORY_LABELS[category].toLowerCase()} in ${cityName} right now.` : 'Nothing in this category yet — tell us what you need.'}</Text>
          <Button label="Tell us what you are looking for" icon="chatbubble-ellipses-outline" onPress={openWanted} />
          <Button label="See all machinery" variant="secondary" onPress={() => router.replace(href(appRoutes.machinery()))} />
        </Card>
      ) : (
        <SectionEmpty
          what="Stone machinery on StoneMarket: bridge saws, polishing lines, CNC and block cutters, new and used, filmed running — every deal handled by StoneMarket."
          line="machinery"
          buyerLabel="Tell us what you are looking for"
          onBuyer={openWanted}
        />
      )}
    </View>
  );

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={
        <StackHeader
          title={title}
          fallback={cityName && category ? appRoutes.machinery(category) : category ? appRoutes.machinery() : appRoutes.buyerHome}
          right={<IconButton icon="information-circle-outline" accessibilityLabel="How buying machinery works" variant="surface" onPress={() => setSheet('how')} />}
        />
      }
    >
      {filterable ? (
        <View style={s.controls}>
          <Input
            value={searchText}
            onChangeText={onSearchText}
            onSubmitEditing={() => applySearch(searchText)}
            placeholder="Search machines (e.g. bridge saw)"
            icon="search"
            accessibilityLabel="Search machinery"
            returnKeyType="search"
            autoCorrect={false}
            maxLength={60}
            right={searchText ? <IconButton icon="close-circle" accessibilityLabel="Clear search" size={18} color="subtle" onPress={() => onSearchText('')} /> : undefined}
            containerStyle={s.search}
          />
          <FilterBar activeCount={machineryFilterCount(filters)} onOpen={() => setSheet('filters')} onClear={clearFilters}>
            <Chip label="Used" selected={filters.condition === 'used'} onPress={() => toggleCondition('used')} />
            <Chip label="New" selected={filters.condition === 'new'} onPress={() => toggleCondition('new')} />
            {chips.map((chip) => (
              <Chip key={chip.key} label={chip.label} icon="close" selected onPress={() => setRouteFilters(withoutMachineryFilter(filters, chip.key))} />
            ))}
          </FilterBar>
        </View>
      ) : null}

      <FeedList
        feed={feed}
        items={items}
        keyOf={keyOf}
        numColumns={2}
        header={header}
        skeleton={<SectionCardSkeleton />}
        renderItem={(m) => (
          <SectionCard
            id={m.id}
            coverUrl={m.coverUrl}
            video={hasVideo(m.media)}
            badge={machineryKind(m)}
            title={m.title}
            lines={[machineryConditionLine(m)]}
            price={machineryPrice(m)}
            priceOnRequest={machineryPriceOnRequest(m)}
            place={machineryPlace(m)}
            onPress={openMachine}
          />
        )}
        emptyComponent={empty}
        onRefreshExtra={refreshExtra}
        endText="You have seen every machine here."
      />

      <MachineryFilterSheet visible={sheet === 'filters'} filters={filters} category={category} onApply={setRouteFilters} onClose={() => setSheet(null)} />
      <Sheet visible={sheet === 'how'} onClose={() => setSheet(null)} title="How buying machinery works here" description="Kaise kaam karta hai">
        <View style={s.how}>
          <HowItWorks title="Three steps" steps={MACHINERY_HOW_IT_WORKS} note="Selling a machine? Listing is free for verified sellers." />
          <Button
            label="Looking for a machine? Tell us"
            icon="chatbubble-ellipses-outline"
            variant="secondary"
            onPress={() => {
              setSheet(null);
              openWanted();
            }}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  controls: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.sm, gap: t.spacing.sm },
  search: { marginHorizontal: t.layout.screenPadding },
  listHeader: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.xs, paddingBottom: t.spacing.lg, gap: t.spacing.lg },
  bleed: { marginHorizontal: -t.layout.screenPadding },
  tiles: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.md },
  tile: { width: 196, gap: t.spacing.xs },
  tileSub: { minHeight: 34 },
  chipBlock: { gap: t.spacing.sm },
  chips: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.sm, alignItems: 'center' },
  empty: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm },
  emptyCard: { gap: t.spacing.md },
  how: { gap: t.spacing.lg, paddingBottom: t.spacing.lg },
}));
