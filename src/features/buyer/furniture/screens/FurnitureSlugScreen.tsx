import { useLocalSearchParams, useRouter } from 'expo-router';

import { FURNITURE_CATEGORY_LABELS } from '@shared/furniture-schema';

import { StackHeader, VerticalGate } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { EmptyState, Screen } from '@/ui';

import { FurnitureBrowse } from '../components/FurnitureBrowse';
import { filtersFromParams, parseFurnitureSlug } from '../model';
import { FurnitureDetailView } from './FurnitureDetailView';

/**
 * /furniture/[slug] — two pages share the segment, as on the site: a category
 * slug ("dining-tables") is the category feed; "<title>-<city>-<id>" (or a bare
 * id) is the piece.
 */
export function FurnitureSlugScreen() {
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  const target = parseFurnitureSlug(params.slug);
  return (
    <VerticalGate vertical="furniture">
      {target.kind === 'detail' ? (
        <FurnitureDetailView id={target.id} />
      ) : target.kind === 'category' ? (
        <FurnitureBrowse
          key={target.category}
          title={FURNITURE_CATEGORY_LABELS[target.category]}
          intro={`Stone ${FURNITURE_CATEGORY_LABELS[target.category].toLowerCase()} from verified sellers, each filmed. Send a message and StoneMarket confirms availability, delivery and price.`}
          category={target.category}
          initialFilters={filtersFromParams(params)}
        />
      ) : (
        <FurnitureNotFound />
      )}
    </VerticalGate>
  );
}

export function FurnitureNotFound() {
  const router = useRouter();
  return (
    <Screen header={<StackHeader fallback={appRoutes.furniture()} />}>
      <EmptyState
        icon="cube-outline"
        title="We could not find that page"
        message="The link may be old. All the furniture and decor is one tap away."
        actionLabel="Browse furniture & decor"
        onAction={() => router.replace(href(appRoutes.furniture()))}
      />
    </Screen>
  );
}
