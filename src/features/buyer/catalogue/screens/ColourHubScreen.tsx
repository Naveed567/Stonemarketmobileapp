import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { STONE_CATEGORIES } from '@shared/listing-schema';
import { STONE_COLOUR_LABELS, isStoneColour } from '@shared/stone-schema';

import { isApiError } from '@/api';
import { StackHeader } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { AppRefreshControl, EmptyState, ErrorState, Screen, usePullToRefresh } from '@/ui';

import { useColourHub } from '../api';
import { AskDesk } from '../components/AskDesk';
import { Crumbs, PageIntro, PageSkeleton, TextLink } from '../components/bits';
import { StoneTile } from '../components/StoneTile';
import { listingCount, rangeLabel } from '../prices';
import { categoryCap, categoryKeyOf } from '../rate-list';
import { askText, materialSlugOf } from '../targets';

const one = (param: string | string[] | undefined): string =>
  String(Array.isArray(param) ? param[0] : (param ?? ''))
    .trim()
    .toLowerCase();

/**
 * /colour/<category>/<colour> — the site's /marble/white: every stone of that
 * material and colour that has live stock, as a comparison list. Each row
 * opens the stone's hub.
 */
export function ColourHubScreen() {
  const s = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string | string[]; colour?: string | string[] }>();
  const category = categoryKeyOf(one(params.category));
  const colour = one(params.colour);
  const valid = (STONE_CATEGORIES as readonly string[]).includes(category) && isStoneColour(colour);

  const hub = useColourHub(valid ? category : null, valid ? colour : null);
  const { refetch } = hub;
  const refresh = usePullToRefresh(refetch);

  const material = materialSlugOf(category);
  const categoryText = category.replace(/_/g, ' ');
  const heading = valid && isStoneColour(colour) ? `${STONE_COLOUR_LABELS[colour]} ${categoryText}` : 'Stone by colour';
  const back = material ? appRoutes.category(material) : appRoutes.categories;
  const header = <StackHeader title={heading} fallback={back} />;

  if (!valid)
    return (
      <Screen header={header}>
        <EmptyState icon="color-palette-outline" title="This colour page does not exist" message="Pick a stone type to see its colours." actionLabel="All categories" onAction={() => router.replace(href(appRoutes.categories))} />
      </Screen>
    );

  const data = hub.data;
  const missing = hub.isError && isApiError(hub.error) && hub.error.isNotFound;
  if (!data && !missing) return <Screen header={header}>{hub.isError ? <ErrorState error={hub.error} onRetry={() => void hub.refetch()} retrying={hub.isRefetching} /> : <PageSkeleton />}</Screen>;

  const profiles = data?.profiles ?? [];
  const label = rangeLabel(data?.range);

  return (
    <Screen header={header} refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />} contentStyle={s.content}>
      <Crumbs crumbs={[{ label: 'Home', path: appRoutes.buyerHome }, { label: categoryCap(category), path: back }, { label: heading }]} />
      {profiles.length > 0 && data ? (
        <>
          <PageIntro title={`${heading} in Pakistan`}>
            {`${profiles.length} ${heading.toLowerCase()} stone${profiles.length === 1 ? '' : 's'} with live stock from verified sellers, ${listingCount(data.total)} in all${label ? ` · ${label}` : ''}. Open a stone to see its rates by city and every slab on video.`}
          </PageIntro>
          <View style={s.list}>
            {profiles.map((p) => (
              <StoneTile key={p.slug} stone={p} onPress={(slug) => router.push(href(appRoutes.stoneHub(slug)))} />
            ))}
          </View>
          <TextLink label={`All ${categoryText}`} onPress={() => router.push(href(back))} />
        </>
      ) : (
        <AskDesk
          title={`No ${heading.toLowerCase()} in stock right now`}
          message="Other colours of this stone are listed — or ask the StoneMarket team to source it."
          whatsappText={askText(heading)}
          actionLabel={`All ${categoryText}`}
          onAction={() => router.replace(href(back))}
        />
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.sm },
  list: { gap: t.spacing.sm },
}));
