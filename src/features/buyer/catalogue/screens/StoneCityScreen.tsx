import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { stoneCitySlug } from '@shared/stone-schema';

import { isApiError } from '@/api';
import { Section, StackHeader } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Card, ErrorState, PriceText, Screen, Text, usePullToRefresh } from '@/ui';

import { useStoneCity, useStoneResolution } from '../api';
import { AskDesk } from '../components/AskDesk';
import { Crumbs, LinkChips, PageIntro, PageSkeleton, TextLink } from '../components/bits';
import { ListingPairs } from '../components/ListingPairs';
import { StoneGone } from '../components/StoneGone';
import { cityGuess } from '../landing';
import { listingCount, rangeLabel, typicalPriceLine, typicalPriceNote } from '../prices';
import { cleanCitySlug, cleanStoneSlug } from '../resolve';
import type { StoneCityHub } from '../types';

/** /stone/<slug>/<city> — one stone's live listings in one base city, with the same stone in other cities. */
export function StoneCityScreen() {
  const params = useLocalSearchParams<{ slug?: string | string[]; city?: string | string[] }>();
  const slug = cleanStoneSlug(params.slug);
  const citySlug = cleanCitySlug(params.city);
  const { resolution, query } = useStoneResolution(slug);

  if (!resolution)
    return (
      <Screen header={<StackHeader title="Stone" />}>
        {query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} /> : <PageSkeleton />}
      </Screen>
    );
  if (resolution.kind === 'gone') return <StoneGone />;
  if (!citySlug) return <Redirect href={href(appRoutes.stoneHub(resolution.kind === 'alias' ? resolution.to : resolution.slug))} />;
  if (resolution.kind === 'alias') return <Redirect href={href(appRoutes.stoneCity(resolution.to, citySlug))} />;
  return <CityHub slug={resolution.slug} citySlug={citySlug} />;
}

function CityHub({ slug, citySlug }: { slug: string; citySlug: string }) {
  const router = useRouter();
  const hub = useStoneCity(slug, citySlug);
  const { refetch } = hub;
  const refresh = usePullToRefresh(refetch);

  if (hub.data) return <CityBody data={hub.data} refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />;

  // 404 = unknown stone / city, or simply no stock there — the hub still has the other cities.
  if (hub.isError && isApiError(hub.error) && hub.error.isNotFound)
    return (
      <Screen header={<StackHeader title={cityGuess(citySlug)} fallback={appRoutes.stoneHub(slug)} />}>
        <AskDesk
          title={`Nothing listed in ${cityGuess(citySlug)} right now`}
          message="Sellers in other cities may have this stone — the StoneMarket team can also source it for you."
          whatsappText={`Hi StoneMarket, I'm looking for ${cityGuess(slug)} in ${cityGuess(citySlug)}. Can you help?`}
          actionLabel="See every city"
          onAction={() => router.replace(href(appRoutes.stoneHub(slug)))}
        />
      </Screen>
    );

  return (
    <Screen header={<StackHeader title={cityGuess(citySlug)} fallback={appRoutes.stoneHub(slug)} />}>
      {hub.isError ? <ErrorState error={hub.error} onRetry={() => void hub.refetch()} retrying={hub.isRefetching} /> : <PageSkeleton />}
    </Screen>
  );
}

function CityBody({ data, refreshing, onRefresh }: { data: StoneCityHub; refreshing: boolean; onRefresh: () => void }) {
  const s = useStyles();
  const router = useRouter();
  const { profile, city, listings, total, range, typical, otherCities } = data;
  const name = profile.name;
  const label = rangeLabel(range);
  const price = typicalPriceLine(typical);
  const note = typicalPriceNote(typical);
  const hubPath = appRoutes.stoneHub(profile.slug);

  const header = (
    <View style={s.block}>
      <Crumbs crumbs={[{ label: 'Home', path: appRoutes.buyerHome }, { label: name, path: hubPath }, { label: city }]} />
      <PageIntro title={`${name} in ${city}`}>
        {`${listingCount(total)} from verified ${city} sellers${label ? ` · current range ${label}` : ''}. Every listing is filmed on video — judge the veining and finish before you inquire, and order through StoneMarket with a buyer guarantee.`}
      </PageIntro>
      {price ? (
        <Card style={s.priceCard}>
          <Text variant="overline" color="muted">
            Typical rate in {city}
          </Text>
          <PriceText size="lg">{price}</PriceText>
          {note ? <Text variant="caption">{note}</Text> : null}
        </Card>
      ) : null}
    </View>
  );

  const footer = (
    <View style={s.block}>
      {total > listings.length ? <Text variant="caption">Showing the first {listings.length} of {total} listings.</Text> : null}
      {otherCities.length > 0 ? (
        <Section title={`${name} in other cities`}>
          <LinkChips links={otherCities.map((c) => ({ key: c.city, label: c.city, count: c.count, path: appRoutes.stoneCity(profile.slug, stoneCitySlug(c.city)) }))} />
        </Section>
      ) : null}
      <TextLink label={`All ${name} listings and prices in Pakistan`} onPress={() => router.push(href(hubPath))} />
    </View>
  );

  return (
    <Screen mode="fixed" header={<StackHeader title={`${name} in ${city}`} fallback={hubPath} />}>
      <ListingPairs blocks={[{ key: 'city', listings }]} header={header} footer={footer} refreshing={refreshing} onRefresh={onRefresh} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  block: { gap: t.spacing.xl, paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm, paddingBottom: t.spacing.lg },
  priceCard: { gap: t.spacing.xs, backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
}));
