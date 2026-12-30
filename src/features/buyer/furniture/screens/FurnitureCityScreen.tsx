import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { FURNITURE_CATEGORY_LABELS } from '@shared/furniture-schema';

import { StackHeader, VerticalGate } from '@/features/buyer/kit';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { ErrorState, Screen, Skeleton } from '@/ui';

import { useFurnitureSitemap } from '../api';
import { FurnitureBrowse } from '../components/FurnitureBrowse';
import { citiesOfCategory, cityFromSlug, parseFurnitureSlug } from '../model';
import { FurnitureNotFound } from './FurnitureSlugScreen';

/**
 * /furniture/[slug]/[city] — one category in one city. The page exists only
 * while that city has a live piece of the category (the site answers 404
 * otherwise); the city name comes from the live facets, not from the URL.
 */
export function FurnitureCityScreen() {
  return (
    <VerticalGate vertical="furniture">
      <CityPage />
    </VerticalGate>
  );
}

function CityPage() {
  const s = useStyles();
  const params = useLocalSearchParams<{ slug?: string; city?: string }>();
  const target = parseFurnitureSlug(params.slug);
  const sitemap = useFurnitureSitemap();

  if (target.kind !== 'category') return <FurnitureNotFound />;
  const heading = FURNITURE_CATEGORY_LABELS[target.category];
  if (sitemap.isPending || sitemap.isError)
    return (
      <Screen header={<StackHeader title={heading} fallback={appRoutes.furniture(target.slug)} />}>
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

  const cityName = cityFromSlug(params.city, citiesOfCategory(sitemap.data, target.category));
  if (!cityName) return <FurnitureNotFound />;
  return (
    <FurnitureBrowse
      key={`${target.category}|${cityName}`}
      title={`${heading} in ${cityName}`}
      intro={`Stone ${heading.toLowerCase()} from verified sellers in ${cityName}, each filmed.`}
      category={target.category}
      cityFixed={cityName}
    />
  );
}

const useStyles = makeStyles((t) => ({
  loading: { gap: t.spacing.lg, paddingTop: t.spacing.lg },
}));
