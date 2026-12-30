import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';

import { StackHeader, VerticalGate } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { EmptyState, Screen } from '@/ui';

import { SupplyBrowse } from '../components/SupplyBrowse';
import { hubLabel, parseSupplySlug } from '../model';
import { SupplyDetailView } from './SupplyDetailView';

/**
 * /supplies/[slug] — three pages share the segment, as on the site: a group
 * slug ("tools-abrasives"), a category slug ("blades-discs"), or
 * "<title>-<city|country>-<id>" (or a bare id) — the item.
 */
export function SupplySlugScreen() {
  const params = useLocalSearchParams<{ slug?: string | string[] }>();
  const raw = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const target = useMemo(() => parseSupplySlug(raw), [raw]);
  return (
    <VerticalGate vertical="supplies">
      {target.kind === 'detail' ? (
        <SupplyDetailView key={target.id} id={target.id} />
      ) : target.kind === 'hub' ? (
        <SupplyBrowse
          key={target.slug}
          title={hubLabel(target.hub)}
          intro={`${hubLabel(target.hub)} for stone work, from verified sellers — new, with brand and country of manufacture shown. Inquire and StoneMarket confirms price, stock and delivery.`}
          hub={target.hub}
        />
      ) : (
        <SupplyNotFound />
      )}
    </VerticalGate>
  );
}

export function SupplyNotFound() {
  const router = useRouter();
  return (
    <Screen header={<StackHeader fallback={appRoutes.supplies()} />}>
      <EmptyState
        icon="disc-outline"
        title="We could not find that page"
        message="The link may be old. All the supplies are one tap away."
        actionLabel="Browse supplies"
        onAction={() => router.replace(href(appRoutes.supplies()))}
      />
    </Screen>
  );
}
