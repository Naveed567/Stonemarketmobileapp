import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { stoneCitySlug } from '@shared/stone-schema';

import { FeedList, Section, StackHeader, useFeedItems } from '@/features/buyer/kit';
import { useListingCities } from '@/features/listings/api';
import { ListingCard, ListingCardSkeleton } from '@/features/listings/components/ListingCard';
import type { FeedResponse, PublicListing } from '@/features/listings/types';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { EmptyState, ErrorState, Screen, Text } from '@/ui';

import { useLandingCombos, useLandingFeed, useStonesInCity } from '../api';
import { AskDesk } from '../components/AskDesk';
import { Crumbs, LinkChips, PageIntro, PageSkeleton } from '../components/bits';
import { categoryDisplay, cityFromSlug, cityGuess, landingPriceRange, landingSiblings, landingSlug, parseLandingSlug } from '../landing';
import { listingCount } from '../prices';
import { materialSlugOf } from '../targets';

const pickListings = (page: FeedResponse): readonly PublicListing[] => page.listings ?? [];
const keyOfListing = (listing: PublicListing): string => listing.id;

/**
 * /landing/<category>-in-<city> — the site's /marble-in-lahore: one stone
 * category in one city, with the popular stones there and the sibling landings
 * that have stock.
 */
export function LandingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ slug?: string | string[] }>();
  const parsed = parseLandingSlug(String(Array.isArray(params.slug) ? params.slug[0] : (params.slug ?? '')).toLowerCase());
  const cities = useListingCities();
  const city = parsed && cities.data ? cityFromSlug(parsed.citySlug, cities.data) : null;

  if (!parsed)
    return (
      <Screen header={<StackHeader title="Stone by city" />}>
        <EmptyState icon="location-outline" title="This page does not exist" message="Browse stone by type, then pick your city." actionLabel="All categories" onAction={() => router.replace(href(appRoutes.categories))} />
      </Screen>
    );

  const guess = `${categoryDisplay(parsed.category)} in ${cityGuess(parsed.citySlug)}`;
  if (!cities.data)
    return (
      <Screen header={<StackHeader title={guess} />}>
        {cities.isError ? <ErrorState error={cities.error} onRetry={() => void cities.refetch()} retrying={cities.isRefetching} /> : <PageSkeleton />}
      </Screen>
    );

  if (!city)
    return (
      <Screen header={<StackHeader title={guess} />}>
        <AskDesk
          title={`No ${categoryDisplay(parsed.category).toLowerCase()} listed in ${cityGuess(parsed.citySlug)} right now`}
          message="Sellers in other cities may have it, and StoneMarket arranges delivery to your site."
          whatsappText={`Hi StoneMarket, I'm looking for ${categoryDisplay(parsed.category).toLowerCase()} in ${cityGuess(parsed.citySlug)}. Can you help?`}
          actionLabel={`See all ${categoryDisplay(parsed.category).toLowerCase()}`}
          onAction={() => router.replace(href(materialSlugOf(parsed.category) ? appRoutes.category(materialSlugOf(parsed.category) as string) : appRoutes.categories))}
        />
      </Screen>
    );

  return <Landing category={parsed.category} city={city} />;
}

function Landing({ category, city }: { category: string; city: string }) {
  const s = useStyles();
  const router = useRouter();
  const feed = useLandingFeed(category, city);
  const listings = useFeedItems(feed.data, pickListings, keyOfListing);
  const combos = useLandingCombos();
  const hubs = useStonesInCity(category, city);
  const { refetch: refetchHubs } = hubs;
  const { refetch: refetchCombos } = combos;
  const refreshExtra = useCallback(() => Promise.all([refetchHubs(), refetchCombos()]), [refetchHubs, refetchCombos]);
  const open = useCallback((listing: PublicListing) => router.push(href(appRoutes.listing(listing))), [router]);

  const display = categoryDisplay(category);
  const heading = `${display} in ${city}`;
  const total = feed.data?.pages[0]?.total ?? 0;
  const range = landingPriceRange(listings);
  const material = materialSlugOf(category);
  const allPath = material ? appRoutes.category(material) : appRoutes.categories;
  const siblings = landingSiblings(combos.data ?? [], category, city);
  const popular = (hubs.data ?? []).slice(0, 10);

  const header = (
    <View style={s.head}>
      <Crumbs crumbs={[{ label: 'Home', path: appRoutes.buyerHome }, { label: display, path: allPath }, { label: heading }]} />
      <PageIntro title={heading}>
        {feed.data
          ? `${listingCount(total)} from verified ${city} sellers${range ? ` · current range ${range}` : ''}. Every listing is filmed on video — judge the veining and finish before you inquire, and order through StoneMarket with a buyer guarantee.`
          : null}
      </PageIntro>
      {popular.length > 0 ? (
        <Section title={`Popular ${display.toLowerCase()} in ${city}`}>
          <LinkChips links={popular.map((h) => ({ key: h.slug, label: h.name, count: h.count, path: appRoutes.stoneCity(h.slug, stoneCitySlug(city)) }))} />
        </Section>
      ) : null}
      {siblings.otherCities.length > 0 ? (
        <Section title={`${display} in other cities`}>
          <LinkChips links={siblings.otherCities.map((c) => ({ key: c, label: `${display} in ${c}`, path: appRoutes.cityLanding(landingSlug(category, c)) }))} />
        </Section>
      ) : null}
      {siblings.otherCategories.length > 0 ? (
        <Section title={`More stone in ${city}`}>
          <LinkChips links={siblings.otherCategories.map((c) => ({ key: c, label: `${categoryDisplay(c)} in ${city}`, path: appRoutes.cityLanding(landingSlug(c, city)) }))} />
        </Section>
      ) : null}
      {listings.length > 0 ? <Text variant="heading">Listings</Text> : null}
    </View>
  );

  return (
    <Screen mode="fixed" header={<StackHeader title={heading} fallback={allPath} />}>
      <FeedList
        feed={feed}
        items={listings}
        keyOf={keyOfListing}
        numColumns={2}
        renderItem={(listing) => <ListingCard listing={listing} onPress={open} />}
        skeleton={<ListingCardSkeleton />}
        header={header}
        onRefreshExtra={refreshExtra}
        endText="You have seen every listing here."
        emptyComponent={
          <AskDesk
            title={`No ${display.toLowerCase()} listed in ${city} right now`}
            message="Sellers in other cities may have it, and StoneMarket arranges delivery to your site."
            whatsappText={`Hi StoneMarket, I'm looking for ${display.toLowerCase()} in ${city}. Can you help?`}
            actionLabel={`See all ${display.toLowerCase()}`}
            onAction={() => router.push(href(allPath))}
          />
        }
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  head: { gap: t.spacing.xl, paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm, paddingBottom: t.spacing.md },
}));
