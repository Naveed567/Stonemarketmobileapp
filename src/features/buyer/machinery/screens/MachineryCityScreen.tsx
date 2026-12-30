import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { MACHINERY_CATEGORY_LABELS } from '@shared/machinery-schema';

import { StackHeader, VerticalGate } from '@/features/buyer/kit';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { ErrorState, Screen, Skeleton } from '@/ui';

import { useMachinerySitemap } from '../api';
import { machineryCities } from '../browse';
import { cityFromSlug, oneParam, type RouteParams } from '../common/slug';
import { MachineryBrowse } from '../components/MachineryBrowse';
import { machinerySlugTarget } from '../filters';
import { MachineryNotFound } from './MachinerySlugScreen';

/**
 * /machinery/[slug]/[city] — one category in one city. The page exists only
 * while that city has a live machine of the category (the site answers 404
 * otherwise); the city name comes from the live facets, not from the URL.
 */
export function MachineryCityScreen() {
  return (
    <VerticalGate vertical="machinery">
      <CityPage />
    </VerticalGate>
  );
}

function CityPage() {
  const s = useStyles();
  const params = useLocalSearchParams() as RouteParams;
  const target = machinerySlugTarget(params.slug);
  const sitemap = useMachinerySitemap();

  if (target?.kind !== 'category') return <MachineryNotFound />;
  const heading = MACHINERY_CATEGORY_LABELS[target.category];
  if (sitemap.isPending || sitemap.isError)
    return (
      <Screen header={<StackHeader title={heading} fallback={appRoutes.machinery(target.category)} />}>
        {sitemap.isError ? (
          <ErrorState error={sitemap.error} onRetry={() => void sitemap.refetch()} retrying={sitemap.isRefetching} />
        ) : (
          <View style={s.loading}>
            <Skeleton height={48} radius={14} />
            <Skeleton height={220} radius={16} />
            <Skeleton height={220} radius={16} />
          </View>
        )}
      </Screen>
    );

  const cityName = cityFromSlug(oneParam(params, 'city'), machineryCities(sitemap.data, target.category));
  if (!cityName) return <MachineryNotFound />;
  return (
    <MachineryBrowse
      key={`${target.category}|${cityName}`}
      title={`${heading} in ${cityName}`}
      intro={`${heading} from verified sellers in ${cityName}, each filmed running.`}
      category={target.category}
      cityName={cityName}
    />
  );
}

const useStyles = makeStyles((t) => ({
  loading: { gap: t.spacing.lg, paddingTop: t.spacing.lg },
}));
