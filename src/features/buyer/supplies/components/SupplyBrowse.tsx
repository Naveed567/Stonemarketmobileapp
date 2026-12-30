import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { SUPPLY_GROUP_LABELS, SUPPLY_GROUP_SLUGS } from '@shared/supplies-schema';

import { FeedList, StackHeader, useFeedItems, useTeamContact } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Button, Card, Chip, IconButton, Input, Screen, Sheet, Text } from '@/ui';

import { FilterBar, HowItWorks, LandingIntro, NoMatches, SectionEmpty } from '../../machinery/common/parts';
import { SectionCardSkeleton } from '../../machinery/common/SectionCard';
import { useRouteFilters } from '../../machinery/common/useRouteFilters';
import { useSuppliesSitemap, useSupplyFeed } from '../api';
import {
  SUPPLY_FILTER_KEYS,
  SUPPLY_HOW_IT_WORKS,
  clearedSupplyFilters,
  hasSupplyFilters,
  hubGroup,
  hubSiblings,
  parseSupplyFilters,
  supplyCountText,
  supplyFeedQuery,
  supplyFilterChips,
  supplyFilterCount,
  supplyGroupTiles,
  supplySlug,
  withoutSupplyFilter,
  type SupplyFilters,
  type SupplyHub,
} from '../model';
import type { PublicSupply, SupplyFeed } from '../types';
import { SupplyCard } from './SupplyCard';
import { SupplyFilterSheet } from './SupplyFilterSheet';

export interface SupplyBrowseProps {
  title: string;
  /** One or two lines above the feed (what this page is). */
  intro: string;
  /** Group / category page: the feed is fixed to it (the path decides, never a query param). */
  hub?: SupplyHub;
}

const pickListings = (page: SupplyFeed) => page.listings;
const keyOf = (item: PublicSupply) => item.id;
const SEARCH_DELAY_MS = 450;

/**
 * The supplies feed behind /supplies and /supplies/<group | category>: search
 * (title + brand + model), an "In stock" quick chip, the filter sheet (brand ·
 * city · seller country · stock · sort), full-width rows with infinite scroll.
 */
export function SupplyBrowse({ title, intro, hub }: SupplyBrowseProps) {
  const s = useStyles();
  const router = useRouter();
  const team = useTeamContact();
  const [filters, setFilters] = useRouteFilters<SupplyFilters>(SUPPLY_FILTER_KEYS, parseSupplyFilters);
  const [searchText, setSearchText] = useState(filters.q ?? '');
  const [sheet, setSheet] = useState<'filters' | 'how' | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const query = useMemo(() => supplyFeedQuery(filters, hub), [filters, hub]);
  const feed = useSupplyFeed(query);
  const sitemap = useSuppliesSitemap();
  const items = useFeedItems(feed.data, pickListings, keyOf);
  const total = feed.data?.pages[0]?.total ?? 0;
  const filtered = hasSupplyFilters(filters);
  // A landing opened as /supplies?category=… is scoped too (the site counts it as filtered).
  const scoped = !!hub || !!filters.category || !!filters.group;

  const applySearch = (text: string) => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    const q = text.trim();
    if ((filters.q ?? '') === q) return;
    setFilters(q ? { ...filters, q } : withoutSupplyFilter(filters, 'q'));
  };
  const onSearchText = (text: string) => {
    setSearchText(text);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => applySearch(text), SEARCH_DELAY_MS);
  };
  const clearFilters = () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    setSearchText('');
    setFilters(clearedSupplyFilters(filters));
  };

  const openItem = useCallback(
    (id: string) => {
      const item = items.find((x) => x.id === id);
      router.push(href(appRoutes.supplies(item ? supplySlug(item) : id)));
    },
    [items, router],
  );
  const { refetch: refetchSitemap } = sitemap;
  const refreshExtra = useCallback(() => refetchSitemap(), [refetchSitemap]);

  const tiles = useMemo(() => (hub ? [] : supplyGroupTiles(sitemap.data).filter((t) => t.count > 0)), [hub, sitemap.data]);
  const siblings = useMemo(() => (hub ? hubSiblings(sitemap.data, hub) : []), [hub, sitemap.data]);
  const group = hub && 'category' in hub ? hubGroup(hub) : null;
  const chips = supplyFilterChips(filters);

  const header = (
    <View style={s.listHeader}>
      {hub ? (
        <Text color="muted">{intro}</Text>
      ) : (
        <LandingIntro icon="disc-outline" overline="Supplies" title="Stone Tools & Supplies" text={intro} assurance="Send an inquiry — StoneMarket confirms price, stock and delivery with the seller." />
      )}
      {tiles.map((tile) => (
        <Card key={tile.group} style={s.tile}>
          <Button
            label={`${tile.label} · ${tile.count} item${tile.count === 1 ? '' : 's'}`}
            variant="ghost"
            size="sm"
            iconRight="chevron-forward"
            fullWidth={false}
            style={s.tileHead}
            onPress={() => router.push(href(appRoutes.supplies(tile.slug)))}
          />
          {tile.categories.length ? (
            <View style={s.wrap}>
              {tile.categories.map((c) => (
                <Chip key={c.category} label={c.label} count={c.count} onPress={() => router.push(href(appRoutes.supplies(c.slug)))} />
              ))}
            </View>
          ) : null}
        </Card>
      ))}
      {hub && (group || siblings.length) ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips}>
          {group ? <Chip label={`All ${SUPPLY_GROUP_LABELS[group].toLowerCase()}`} icon="chevron-back" onPress={() => router.replace(href(appRoutes.supplies(SUPPLY_GROUP_SLUGS[group])))} /> : null}
          {siblings.map((c) => (
            <Chip key={c.category} label={c.label} count={c.count} selected={c.active} onPress={c.active ? undefined : () => router.replace(href(appRoutes.supplies(c.slug)))} />
          ))}
        </ScrollView>
      ) : null}
      {feed.isSuccess && items.length ? <Text variant="subheading">{supplyCountText(total, filtered, scoped)}</Text> : null}
    </View>
  );

  const empty = (
    <View style={s.empty}>
      {filtered ? (
        <NoMatches text="No supplies match these filters." onClear={clearFilters} />
      ) : scoped ? (
        <Card style={s.emptyCard}>
          <Text align="center">Nothing here yet.</Text>
          <Button label="See all supplies" variant="secondary" onPress={() => router.replace(href(appRoutes.supplies()))} />
        </Card>
      ) : (
        <SectionEmpty
          what="Supplies on StoneMarket: diamond blades, segments, polishing pads, router bits, adhesives, sealers, cleaners, fixings and safety gear for stone fabricators and fixers — new, with brand and country of manufacture on every item."
          line="supplies"
          buyerLabel={team.whatsappNumber ? 'Ask StoneMarket on WhatsApp' : undefined}
          onBuyer={team.whatsappNumber ? () => team.openWhatsApp('Assalam o alaikum, I am looking for stone tools / supplies — ') : undefined}
          buyerIcon="logo-whatsapp"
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
          fallback={hub ? appRoutes.supplies() : appRoutes.buyerHome}
          right={<IconButton icon="information-circle-outline" accessibilityLabel="How buying supplies works" variant="surface" onPress={() => setSheet('how')} />}
        />
      }
    >
      <View style={s.controls}>
        <Input
          value={searchText}
          onChangeText={onSearchText}
          onSubmitEditing={() => applySearch(searchText)}
          placeholder="Search (e.g. 350 mm blade)"
          icon="search"
          accessibilityLabel="Search supplies"
          returnKeyType="search"
          autoCorrect={false}
          maxLength={60}
          right={searchText ? <IconButton icon="close-circle" accessibilityLabel="Clear search" size={18} color="subtle" onPress={() => onSearchText('')} /> : undefined}
          containerStyle={s.search}
        />
        <FilterBar activeCount={supplyFilterCount(filters)} onOpen={() => setSheet('filters')} onClear={clearFilters}>
          <Chip
            label="In stock"
            icon="cube-outline"
            selected={filters.stock === 'in_stock'}
            onPress={() => setFilters(filters.stock === 'in_stock' ? withoutSupplyFilter(filters, 'stock') : { ...filters, stock: 'in_stock' })}
          />
          {filters.stock === 'on_order' ? <Chip label="On order" icon="close" selected onPress={() => setFilters(withoutSupplyFilter(filters, 'stock'))} /> : null}
          {chips.map((chip) => (
            <Chip key={chip.key} label={chip.label} icon="close" selected onPress={() => setFilters(withoutSupplyFilter(filters, chip.key))} />
          ))}
        </FilterBar>
      </View>

      <FeedList
        feed={feed}
        items={items}
        keyOf={keyOf}
        numColumns={1}
        header={header}
        skeleton={<SectionCardSkeleton layout="row" />}
        renderItem={(item) => <SupplyCard item={item} onPress={openItem} />}
        emptyComponent={empty}
        onRefreshExtra={refreshExtra}
        endText="You have seen every item here."
      />

      <SupplyFilterSheet visible={sheet === 'filters'} filters={filters} sitemap={sitemap.data} onApply={setFilters} onClose={() => setSheet(null)} />
      <Sheet visible={sheet === 'how'} onClose={() => setSheet(null)} title="How buying supplies works here" description="Kaise kaam karta hai">
        <View style={s.how}>
          <HowItWorks title="Three steps" steps={SUPPLY_HOW_IT_WORKS} />
        </View>
      </Sheet>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  controls: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.sm, gap: t.spacing.sm },
  search: { marginHorizontal: t.layout.screenPadding },
  listHeader: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.xs, paddingBottom: t.spacing.lg, gap: t.spacing.lg },
  tile: { gap: t.spacing.sm },
  tileHead: { alignSelf: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  bleed: { marginHorizontal: -t.layout.screenPadding },
  chips: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.sm, alignItems: 'center' },
  empty: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm },
  emptyCard: { gap: t.spacing.md },
  how: { paddingBottom: t.spacing.lg },
}));
