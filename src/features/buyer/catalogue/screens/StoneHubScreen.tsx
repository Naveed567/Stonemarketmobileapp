import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Share, View } from 'react-native';

import { STONE_COLOUR_LABELS, isStoneColour, stoneCitySlug, stoneHubPath } from '@shared/stone-schema';

import { isApiError } from '@/api';
import { Section, StackHeader } from '@/features/buyer/kit';
import type { PublicListing } from '@/features/listings/types';
import { href, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Button, Card, ErrorState, IconButton, PriceText, Screen, Text, usePullToRefresh } from '@/ui';

import { useStoneHub, useStoneResolution } from '../api';
import { Crumbs, PageIntro, PageSkeleton, TextLink } from '../components/bits';
import { Faq } from '../components/Faq';
import { ListingPairs, type ListingBlock } from '../components/ListingPairs';
import { NotifyMeForm } from '../components/NotifyMeForm';
import { PriceByCity } from '../components/PriceByCity';
import { StoneGone } from '../components/StoneGone';
import { StoneTile } from '../components/StoneTile';
import { VideoStrip } from '../components/VideoStrip';
import { calculatorPath } from '../doors';
import { listingCount, rangeLabel, typicalPriceLine, typicalPriceNote } from '../prices';
import { categoryCap } from '../rate-list';
import { cleanStoneSlug } from '../resolve';
import { materialSlugOf } from '../targets';
import type { StoneHub } from '../types';

const paragraphs = (text: string | null): string[] =>
  (text ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

/**
 * /stone/<slug> — the stone hub: price range (typical, by city), every live
 * listing grouped by grade, videos, related stones, FAQ; a "notify me" form
 * while nothing is in stock. An alias slug is replaced by its canonical one;
 * a retired slug shows "no longer available".
 */
export function StoneHubScreen() {
  const params = useLocalSearchParams<{ slug?: string | string[] }>();
  const slug = cleanStoneSlug(params.slug);
  const { resolution, query } = useStoneResolution(slug);

  if (!resolution)
    return (
      <Screen header={<StackHeader title="Stone" />}>
        {query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} /> : <PageSkeleton />}
      </Screen>
    );
  if (resolution.kind === 'alias') return <Redirect href={href(appRoutes.stoneHub(resolution.to))} />;
  if (resolution.kind === 'gone') return <StoneGone />;
  return <Hub slug={resolution.slug} />;
}

function Hub({ slug }: { slug: string }) {
  const hub = useStoneHub(slug);
  const { refetch } = hub;
  const refresh = usePullToRefresh(refetch);

  if (hub.data) return <HubBody data={hub.data} refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />;
  if (hub.isError && isApiError(hub.error) && hub.error.isNotFound) return <StoneGone />;
  return (
    <Screen header={<StackHeader title="Stone" />}>
      {hub.isError ? <ErrorState error={hub.error} onRetry={() => void hub.refetch()} retrying={hub.isRefetching} /> : <PageSkeleton />}
    </Screen>
  );
}

function HubBody({ data, refreshing, onRefresh }: { data: StoneHub; refreshing: boolean; onRefresh: () => void }) {
  const s = useStyles();
  const router = useRouter();
  const { profile, listings, total, sections, priceByCity, range, typical, cities, alsoKnownAs, related, faq } = data;
  const name = profile.name;
  const label = rangeLabel(range);
  const price = typicalPriceLine(typical);
  const note = typicalPriceNote(typical);
  const material = materialSlugOf(profile.category);
  const colourLabel = profile.colour && isStoneColour(profile.colour) ? STONE_COLOUR_LABELS[profile.colour] : null;
  const videos = listings.filter((l) => l.media?.some((m) => m.type === 'video')).slice(0, 10);
  const intro = paragraphs(profile.intro);
  const category = profile.category.replace(/_/g, ' ');

  const blocks: ListingBlock[] =
    total === 0
      ? []
      : sections.map((sec, i) => ({
          key: sec.label || `all-${i}`,
          title: sec.label ? `${name} — ${sec.label}` : `${name} listings`,
          caption: listingCount(sec.listings.length),
          listings: sec.listings,
        }));

  const openStone = (to: string) => router.push(href(appRoutes.stoneHub(to)));
  const openListing = (listing: PublicListing) => router.push(href(appRoutes.listing(listing)));
  const share = () => void Share.share({ message: `${name} price in Pakistan — ${webUrl('buyer', stoneHubPath(profile.slug))}` }).catch(() => undefined);

  const header = (
    <View style={s.block}>
      <Crumbs
        crumbs={[{ label: 'Home', path: appRoutes.buyerHome }, { label: categoryCap(profile.category), path: material ? appRoutes.category(material) : appRoutes.search({ q: category }) }, { label: name }]}
      />
      <PageIntro title={`${name} price in Pakistan`}>
        {total > 0
          ? `${listingCount(total)} available in ${cities.join(', ')}${label ? ` · current range ${label}` : ''}. Every listing is filmed on video — judge the veining and finish before you inquire, and order through StoneMarket with a buyer guarantee.`
          : `No verified seller has ${name} listed at the moment. Leave your number below and we will tell you the moment it is back, or browse the related stones.`}
      </PageIntro>
      {alsoKnownAs.length > 0 ? <Text variant="caption">Also known as {alsoKnownAs.join(', ')}.</Text> : null}

      {price ? (
        <Card style={s.priceCard}>
          <Text variant="overline" color="muted">
            Typical rate
          </Text>
          <PriceText size="lg">{price}</PriceText>
          {note ? <Text variant="caption">{note}</Text> : null}
        </Card>
      ) : null}

      {total > 0 ? <TextLink label={`Calculate how much ${name} you need`} onPress={() => router.push(href(calculatorPath(listings[0]?.refNumber)))} /> : null}

      {intro.length > 0 ? (
        <View style={s.paras} accessibilityLabel={`About ${name}`}>
          {intro.map((p, i) => (
            <Text key={i}>{p}</Text>
          ))}
        </View>
      ) : null}

      {priceByCity.length > 0 ? (
        <Section title={`${name} price by city`}>
          <PriceByCity stoneName={name} rows={priceByCity} onOpenCity={(city) => router.push(href(appRoutes.stoneCity(profile.slug, stoneCitySlug(city))))} />
          <TextLink
            label={profile.category === 'marble' || profile.category === 'granite' ? `See all ${category} prices in Pakistan` : "See this month's rate list for every stone"}
            onPress={() => router.push(href(appRoutes.rateList))}
          />
        </Section>
      ) : null}

      {total === 0 ? <NotifyMeForm slug={profile.slug} stoneName={name} /> : null}
    </View>
  );

  const footer = (
    <View style={s.block}>
      {total > listings.length ? <Button label={`See all ${total} listings`} variant="secondary" onPress={() => router.push(href(appRoutes.search({ q: name })))} /> : null}

      {videos.length > 1 ? (
        <Section title={`Watch ${name} on video`}>
          <Text color="muted" style={s.lead}>
            Real slabs filmed at the seller&apos;s factory — tap to watch and inquire.
          </Text>
          <VideoStrip listings={videos} onPress={openListing} />
        </Section>
      ) : null}

      {related.length > 0 ? (
        <Section title="Buyers also compare">
          <View style={s.list}>
            {related.map((r) => (
              <StoneTile key={r.slug} stone={r} onPress={openStone} />
            ))}
          </View>
          {colourLabel && profile.colour && material ? (
            <TextLink label={`All ${colourLabel.toLowerCase()} ${category} in Pakistan`} onPress={() => router.push(href(appRoutes.colourHub(material, profile.colour as string)))} />
          ) : null}
        </Section>
      ) : null}

      {faq.length > 0 ? (
        <Section title={`${name} — common questions`}>
          <Faq items={faq} />
        </Section>
      ) : null}
    </View>
  );

  return (
    <Screen mode="fixed" header={<StackHeader title={name} right={<IconButton icon="share-outline" accessibilityLabel={`Share ${name}`} onPress={share} />} />}>
      <ListingPairs blocks={blocks} header={header} footer={footer} refreshing={refreshing} onRefresh={onRefresh} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  block: { gap: t.spacing.xl, paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm, paddingBottom: t.spacing.lg },
  priceCard: { gap: t.spacing.xs, backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
  paras: { gap: t.spacing.md },
  lead: { marginTop: -t.spacing.sm },
  list: { gap: t.spacing.sm },
}));
