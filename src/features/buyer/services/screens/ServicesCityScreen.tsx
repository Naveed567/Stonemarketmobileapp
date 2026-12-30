import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import type { ServiceType, Subcategory } from '@shared/fixers-schema';

import { StackHeader, VerticalGate } from '@/features/buyer/kit';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { ErrorState, Screen, Skeleton } from '@/ui';

import { useServicesSitemap } from '../api';
import { ServicesBrowse } from '../components/ServicesBrowse';
import { cityFromSlugList, comboCities, resolveServiceSub } from '../model';
import { ServicesNotFound } from './ServicesSlugScreen';

/**
 * /services/[type]/[sub]/[city] — a sub-category in one city. As on the site
 * the page exists only while ≥ 1 live provider covers that city (the cities
 * come from `GET /api/fixers/sitemap`).
 */
export function ServicesCityScreen() {
  const params = useLocalSearchParams<{ type?: string | string[]; sub?: string | string[]; city?: string | string[] }>();
  const target = resolveServiceSub(params.type, params.sub);
  return <VerticalGate vertical="services">{target ? <CityPage type={target.type} sub={target.sub} citySlug={params.city} /> : <ServicesNotFound />}</VerticalGate>;
}

function CityPage({ type, sub, citySlug }: { type: ServiceType; sub: Subcategory; citySlug: string | string[] | undefined }) {
  const s = useStyles();
  const sitemap = useServicesSitemap();
  if (!sitemap.data) {
    return (
      <Screen header={<StackHeader title="Services" fallback={appRoutes.services()} />}>
        {sitemap.isError ? (
          <ErrorState error={sitemap.error} onRetry={() => void sitemap.refetch()} retrying={sitemap.isRefetching} />
        ) : (
          <View style={s.loading}>
            <Skeleton height={28} width="70%" />
            <Skeleton height={150} radius={20} />
            <Skeleton height={150} radius={20} />
          </View>
        )}
      </Screen>
    );
  }
  const city = cityFromSlugList(citySlug, comboCities(sitemap.data, type, sub.key));
  return city ? <ServicesBrowse key={`${type}/${sub.key}/${city}`} type={type} sub={sub.key} cityFixed={city} /> : <ServicesNotFound />;
}

const useStyles = makeStyles((t) => ({
  loading: { gap: t.spacing.lg, paddingTop: t.spacing.lg },
}));
