import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';

import { FeedList, StackHeader, VerticalGate, useFeedItems, useTeamContact } from '@/features/buyer/kit';
import { hasVideo } from '@/features/buyer/machinery/common/media';
import { FilterBar, HowItWorks, LandingIntro, NoMatches, SectionEmpty } from '@/features/buyer/machinery/common/parts';
import { SectionCard, SectionCardSkeleton } from '@/features/buyer/machinery/common/SectionCard';
import { useRouteFilters } from '@/features/buyer/machinery/common/useRouteFilters';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Banner, Chip, IconButton, Input, Screen, Sheet, Text } from '@/ui';

import { useBlocksFeed, useBlocksSitemap } from '../api';
import { BlockFilterSheet } from '../components/BlockFilterSheet';
import {
  BLOCKS_HOW_IT_WORKS,
  BLOCK_FILTER_KEYS,
  blockCountText,
  blockFilterChips,
  blockFilterCount,
  blockKind,
  blockOrigin,
  blockPrice,
  blockPriceOnRequest,
  blockSlug,
  blockStockLine,
  hasBlockFilters,
  parseBlockFilters,
  withoutBlockFilter,
} from '../model';
import type { BlockFeed, PublicBlock } from '../types';

const pickListings = (page: BlockFeed) => page.listings;
const keyOf = (m: PublicBlock) => m.id;
const SEARCH_DELAY_MS = 450;

/**
 * /blocks — ONE section for Pakistani export blocks and blocks from quarries
 * abroad: search, the two-level origin filter, location, stone type, grade and
 * terms (also from the URL's query), a two-column grid with infinite scroll.
 * Bulk only; the feed has one order (newest first).
 */
export function BlocksLandingScreen() {
  return (
    <VerticalGate vertical="blocks">
      <Landing />
    </VerticalGate>
  );
}

function Landing() {
  const s = useStyles();
  const router = useRouter();
  const team = useTeamContact();
  const [filters, setFilters] = useRouteFilters(BLOCK_FILTER_KEYS, parseBlockFilters);
  const [searchText, setSearchText] = useState(filters.q ?? '');
  const [sheet, setSheet] = useState<'filters' | 'how' | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const feed = useBlocksFeed(filters);
  const sitemap = useBlocksSitemap();
  const items = useFeedItems(feed.data, pickListings, keyOf);
  const total = feed.data?.pages[0]?.total ?? 0;
  const filtered = hasBlockFilters(filters);

  const applySearch = (text: string) => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    const q = text.trim();
    if ((filters.q ?? '') === q) return;
    const next = { ...filters };
    if (q) next.q = q;
    else delete next.q;
    setFilters(next);
  };
  const onSearchText = (text: string) => {
    setSearchText(text);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => applySearch(text), SEARCH_DELAY_MS);
  };
  const clearFilters = () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    setSearchText('');
    setFilters({});
  };
  const toggleOrigin = (origin: 'pk' | 'abroad') => {
    const next = { ...filters };
    delete next.country;
    if (filters.origin === origin && !filters.country) delete next.origin;
    else next.origin = origin;
    setFilters(next);
  };

  const openLot = useCallback(
    (id: string) => {
      const lot = items.find((m) => m.id === id);
      router.push(href(appRoutes.blocks(lot ? blockSlug(lot) : id)));
    },
    [items, router],
  );
  const { refetch: refetchSitemap } = sitemap;
  const refreshExtra = useCallback(() => refetchSitemap(), [refetchSitemap]);
  const chips = blockFilterChips(filters).filter((chip) => chip.key !== 'origin' || !!filters.country);

  const header = (
    <View style={s.listHeader}>
      <Banner tone="info" message="Looking for slabs or tiles?" actionLabel="Browse stone from sellers in Pakistan" onAction={() => router.push(href(appRoutes.search()))} />
      <LandingIntro
        icon="cube-outline"
        overline="Blocks"
        title="Stone Blocks — Export & Import"
        text="Raw marble, granite and onyx blocks from Pakistani quarries and from quarries abroad. Country of origin on every lot. Bulk only, for processors and stone traders."
        assurance="Request a quote — StoneMarket confirms availability and handles the deal; imported lots can be quoted landed in PKR."
      />
      {feed.isSuccess && items.length ? <Text variant="subheading">{blockCountText(total, filtered)}</Text> : null}
    </View>
  );

  const empty = (
    <View style={s.empty}>
      {filtered ? (
        <NoMatches text="No lots match these filters." onClear={clearFilters} />
      ) : (
        <SectionEmpty
          what="Stone blocks on StoneMarket: raw marble, granite and onyx blocks from Pakistani quarries and from quarries abroad, bulk only, quoted and handled by StoneMarket."
          line="blocks"
          buyerLabel={team.whatsappNumber ? 'Need blocks? Ask us on WhatsApp' : undefined}
          buyerIcon="logo-whatsapp"
          onBuyer={() => team.openWhatsApp('Assalam o alaikum, I process stone and need blocks — ')}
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
          title="Blocks"
          fallback={appRoutes.buyerHome}
          right={<IconButton icon="information-circle-outline" accessibilityLabel="How buying blocks works" variant="surface" onPress={() => setSheet('how')} />}
        />
      }
    >
      <View style={s.controls}>
        <Input
          value={searchText}
          onChangeText={onSearchText}
          onSubmitEditing={() => applySearch(searchText)}
          placeholder="Search blocks (stone or quarry)"
          icon="search"
          accessibilityLabel="Search blocks"
          returnKeyType="search"
          autoCorrect={false}
          maxLength={60}
          right={searchText ? <IconButton icon="close-circle" accessibilityLabel="Clear search" size={18} color="subtle" onPress={() => onSearchText('')} /> : undefined}
          containerStyle={s.search}
        />
        <FilterBar activeCount={blockFilterCount(filters)} onOpen={() => setSheet('filters')} onClear={clearFilters}>
          <Chip label="Pakistan" selected={filters.origin === 'pk'} onPress={() => toggleOrigin('pk')} />
          <Chip label="Outside Pakistan" selected={filters.origin === 'abroad' && !filters.country} onPress={() => toggleOrigin('abroad')} />
          {chips.map((chip) => (
            <Chip key={chip.key} label={chip.label} icon="close" selected onPress={() => setFilters(withoutBlockFilter(filters, chip.key))} />
          ))}
        </FilterBar>
      </View>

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
            badge={blockKind(m)}
            title={m.title}
            lines={[blockStockLine(m)]}
            price={blockPrice(m)}
            priceOnRequest={blockPriceOnRequest(m)}
            place={blockOrigin(m)}
            onPress={openLot}
          />
        )}
        emptyComponent={empty}
        onRefreshExtra={refreshExtra}
        endText="You have seen every block lot here."
      />

      <BlockFilterSheet visible={sheet === 'filters'} filters={filters} sitemap={sitemap.data} onApply={setFilters} onClose={() => setSheet(null)} />
      <Sheet visible={sheet === 'how'} onClose={() => setSheet(null)} title="How buying blocks works here">
        <View style={s.how}>
          <HowItWorks title="Three steps" steps={BLOCKS_HOW_IT_WORKS} />
        </View>
      </Sheet>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  controls: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.sm, gap: t.spacing.sm },
  search: { marginHorizontal: t.layout.screenPadding },
  listHeader: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.xs, paddingBottom: t.spacing.lg, gap: t.spacing.lg },
  empty: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm },
  how: { gap: t.spacing.lg, paddingBottom: t.spacing.lg },
}));
