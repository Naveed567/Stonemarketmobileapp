import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { FURNITURE_CATEGORY_LABELS, FURNITURE_CATEGORY_SLUGS, type FurnitureCategory } from '@shared/furniture-schema';

import { FeedList, StackHeader, useFeedItems, useTeamContact } from '@/features/buyer/kit';
import { href, openWeb, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Chip, EmptyState, IconButton, Input, PickerSheet, Screen, Sheet, Text, type SelectOption } from '@/ui';

import { useFurnitureFeed, useFurnitureSitemap } from '../api';
import {
  categoryTiles,
  citiesOfCategory,
  feedQueryOf,
  furnitureCitySlug,
  hasFurnitureFilters,
  piecesCountText,
  pieceSlug,
  priceChipLabel,
  EMPTY_FURNITURE_FILTERS,
  type FurnitureFilters,
} from '../model';
import type { FurnitureFeed, PublicFurniture } from '../types';
import { FurnitureCard, FurnitureCardSkeleton } from './FurnitureCard';
import { PriceFilterSheet } from './PriceFilterSheet';

export interface FurnitureBrowseProps {
  title: string;
  /** One or two lines above the grid (what this page is). */
  intro: string;
  /** Category page / category × city page: the feed is fixed to it. */
  category?: FurnitureCategory;
  /** Category × city page: the city is part of the page — no city filter. */
  cityFixed?: string;
  /** From the route's query string (`filtersFromParams`). */
  initialFilters?: FurnitureFilters;
}

const pickListings = (page: FurnitureFeed) => page.listings;
const keyOf = (piece: PublicFurniture) => piece.id;
const SEARCH_DELAY_MS = 450;
const HOW_IT_WORKS = [
  'Watch the piece on video — size, finish and stock are on the page.',
  'Send a message — StoneMarket confirms availability, delivery and the final price.',
  'Pay 50% advance to StoneMarket; the seller dispatches; balance on delivery — with the buyer guarantee.',
];

/**
 * The furniture feed behind /furniture, /furniture/<category> and
 * /furniture/<category>/<city>: own search box (the API's "contains" filter),
 * city / price / made-to-order chips, two-column grid with infinite scroll.
 * The API has ONE order (cheapest-ranked, then newest) — there is no sort.
 */
export function FurnitureBrowse({ title, intro, category, cityFixed, initialFilters }: FurnitureBrowseProps) {
  const s = useStyles();
  const router = useRouter();
  const team = useTeamContact();
  const [filters, setFilters] = useState<FurnitureFilters>(initialFilters ?? EMPTY_FURNITURE_FILTERS);
  const [searchText, setSearchText] = useState(filters.q);
  const [sheet, setSheet] = useState<'city' | 'price' | 'how' | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const query = useMemo(() => feedQueryOf(filters, { category, city: cityFixed }), [filters, category, cityFixed]);
  const feed = useFurnitureFeed(query);
  const sitemap = useFurnitureSitemap();
  const items = useFeedItems(feed.data, pickListings, keyOf);
  const total = feed.data?.pages[0]?.total ?? 0;
  const filtered = hasFurnitureFilters(filters);

  const applySearch = (text: string) => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    setFilters((f) => (f.q === text.trim() ? f : { ...f, q: text.trim() }));
  };
  const onSearchText = (text: string) => {
    setSearchText(text);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => applySearch(text), SEARCH_DELAY_MS);
  };
  const clearFilters = () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    setSearchText('');
    setFilters(EMPTY_FURNITURE_FILTERS);
  };

  const openPiece = useCallback((piece: PublicFurniture) => router.push(href(appRoutes.furniture(pieceSlug(piece)))), [router]);
  const { refetch: refetchSitemap } = sitemap;
  const refreshExtra = useCallback(() => refetchSitemap(), [refetchSitemap]);

  const cityOptions = useMemo<SelectOption[]>(
    () => [{ value: '', label: 'All cities' }, ...(sitemap.data?.cities ?? []).map((c) => ({ value: c.city, label: c.city, description: `${c.count} piece${c.count === 1 ? '' : 's'}` }))],
    [sitemap.data],
  );
  const tiles = useMemo(() => (category ? [] : categoryTiles(sitemap.data)), [category, sitemap.data]);
  const cityLinks = useMemo(() => (category && !cityFixed ? citiesOfCategory(sitemap.data, category) : []), [category, cityFixed, sitemap.data]);

  const header = (
    <View style={s.listHeader}>
      <Text color="muted">{intro}</Text>
      {tiles.length ? (
        <ChipRow label="Categories">
          {tiles.map((tile) => (
            <Chip key={tile.category} label={tile.label} count={tile.count || undefined} onPress={() => router.push(href(appRoutes.furniture(FURNITURE_CATEGORY_SLUGS[tile.category])))} />
          ))}
        </ChipRow>
      ) : null}
      {category && cityLinks.length ? (
        <ChipRow label={`${FURNITURE_CATEGORY_LABELS[category]} by city`}>
          {cityLinks.map((city) => (
            <Chip key={city} label={city} icon="location-outline" onPress={() => router.push(href(appRoutes.furniture(FURNITURE_CATEGORY_SLUGS[category], furnitureCitySlug(city))))} />
          ))}
        </ChipRow>
      ) : null}
      {feed.isSuccess && items.length ? (
        <Text variant="subheading">{filtered || category ? piecesCountText(total, filtered) : 'Latest pieces'}</Text>
      ) : null}
    </View>
  );

  const empty = filtered ? (
    <EmptyState icon="search-outline" title="No pieces match these filters" message="Try another city, a wider price range or fewer words." actionLabel="Clear filters" onAction={clearFilters} />
  ) : category ? (
    <EmptyState
      icon="cube-outline"
      title={cityFixed ? `Nothing in ${cityFixed} right now` : 'Nothing in this category yet'}
      message="Pieces come and go — have a look at the rest of the furniture and decor."
      actionLabel="See all furniture & decor"
      onAction={() => router.replace(href(appRoutes.furniture()))}
    />
  ) : (
    <EmptyState
      icon="cube-outline"
      title="No pieces listed yet"
      message="Stone furniture and decor on StoneMarket: ready-made tables, vanity tops, basins, fountains and wall art in marble, onyx and granite, filmed piece by piece and ordered with the buyer guarantee."
      actionLabel={team.whatsappNumber ? 'Ask StoneMarket on WhatsApp' : undefined}
      onAction={team.whatsappNumber ? () => team.openWhatsApp('Assalam o alaikum, I am looking for stone furniture / decor — ') : undefined}
      secondaryLabel="Sell furniture? List yours — free"
      onSecondary={() => void openWeb(webUrl('seller', '/signup?line=furniture'))}
    />
  );

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={<StackHeader title={title} fallback={category ? appRoutes.furniture() : appRoutes.buyerHome} right={<IconButton icon="information-circle-outline" accessibilityLabel="How buying furniture works" variant="surface" onPress={() => setSheet('how')} />} />}
    >
      <View style={s.controls}>
        <Input
          value={searchText}
          onChangeText={onSearchText}
          onSubmitEditing={() => applySearch(searchText)}
          placeholder="Search pieces (e.g. onyx table)"
          icon="search"
          accessibilityLabel="Search furniture"
          returnKeyType="search"
          autoCorrect={false}
          maxLength={60}
          right={searchText ? <IconButton icon="close-circle" accessibilityLabel="Clear search" size={18} color="subtle" onPress={() => onSearchText('')} /> : undefined}
          containerStyle={s.search}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.chips}>
          {cityFixed ? null : <Chip label={filters.city ?? 'All cities'} icon="location-outline" selected={!!filters.city} onPress={() => setSheet('city')} />}
          <Chip label={priceChipLabel(filters)} icon="pricetag-outline" selected={!!(filters.minPrice || filters.maxPrice)} onPress={() => setSheet('price')} />
          <Chip label="Made to order" icon="construct-outline" selected={filters.madeToOrder} onPress={() => setFilters((f) => ({ ...f, madeToOrder: !f.madeToOrder }))} />
          {filtered ? <Chip label="Clear" icon="close" onPress={clearFilters} /> : null}
        </ScrollView>
      </View>

      <FeedList
        feed={feed}
        items={items}
        keyOf={keyOf}
        numColumns={2}
        header={header}
        skeleton={<FurnitureCardSkeleton />}
        renderItem={(piece) => <FurnitureCard piece={piece} onPress={openPiece} />}
        emptyComponent={empty}
        onRefreshExtra={refreshExtra}
        endText="You have seen every piece here."
      />

      <PickerSheet
        visible={sheet === 'city'}
        title="City"
        options={cityOptions}
        value={filters.city ?? ''}
        onChange={(city) => {
          setFilters((f) => ({ ...f, city: city || null }));
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <PriceFilterSheet visible={sheet === 'price'} minPrice={filters.minPrice} maxPrice={filters.maxPrice} onApply={(range) => setFilters((f) => ({ ...f, ...range }))} onClose={() => setSheet(null)} />
      <Sheet visible={sheet === 'how'} onClose={() => setSheet(null)} title="How buying furniture works here" description="Kaise kaam karta hai">
        <View style={s.steps}>
          {HOW_IT_WORKS.map((step, i) => (
            <View key={step} style={s.step}>
              <Text variant="bodyStrong" color="brand">
                {i + 1}.
              </Text>
              <Text style={s.flex}>{step}</Text>
            </View>
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}

function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.chipBlock}>
      <Text variant="overline">{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips}>
        {children}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  controls: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.sm, gap: t.spacing.sm },
  search: { marginHorizontal: t.layout.screenPadding },
  chips: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.sm, alignItems: 'center' },
  listHeader: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.xs, paddingBottom: t.spacing.lg, gap: t.spacing.lg },
  chipBlock: { gap: t.spacing.sm },
  bleed: { marginHorizontal: -t.layout.screenPadding },
  steps: { gap: t.spacing.md, paddingBottom: t.spacing.lg },
  step: { flexDirection: 'row', gap: t.spacing.sm, alignItems: 'flex-start' },
}));
