import { useLocalSearchParams, useRouter } from 'expo-router';

import { MACHINERY_CATEGORY_LABELS, MACHINERY_CATEGORY_SUBHEADS } from '@shared/machinery-schema';

import { StackHeader, VerticalGate } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { EmptyState, Screen } from '@/ui';

import { MachineryBrowse } from '../components/MachineryBrowse';
import { machinerySlugTarget } from '../filters';
import { MachineryDetailView } from './MachineryDetailView';

/**
 * /machinery/[slug] — two pages share the segment, as on the site: a category
 * key ("cutting") is the category feed; "<title>-<category>-<id>" (or a bare
 * id) is the machine.
 */
export function MachinerySlugScreen() {
  const params = useLocalSearchParams<{ slug?: string | string[] }>();
  const target = machinerySlugTarget(params.slug);
  return (
    <VerticalGate vertical="machinery">
      {target?.kind === 'detail' ? (
        <MachineryDetailView key={target.id} id={target.id} />
      ) : target?.kind === 'category' ? (
        <MachineryBrowse
          key={target.category}
          title={MACHINERY_CATEGORY_LABELS[target.category]}
          intro={`${MACHINERY_CATEGORY_SUBHEADS[target.category]}. From verified sellers, each filmed running — send a message and StoneMarket confirms availability and arranges your visit.`}
          category={target.category}
        />
      ) : (
        <MachineryNotFound />
      )}
    </VerticalGate>
  );
}

export function MachineryNotFound() {
  const router = useRouter();
  return (
    <Screen header={<StackHeader fallback={appRoutes.machinery()} />}>
      <EmptyState
        icon="construct-outline"
        title="We could not find that page"
        message="The link may be old. All the machinery is one tap away."
        actionLabel="Browse machinery"
        onAction={() => router.replace(href(appRoutes.machinery()))}
      />
    </Screen>
  );
}
