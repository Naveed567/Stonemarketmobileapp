import { useLocalSearchParams, useRouter } from 'expo-router';

import { StackHeader, VerticalGate } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { EmptyState, Screen } from '@/ui';

import { ServicesBrowse } from '../components/ServicesBrowse';
import { resolveServiceSegment } from '../model';
import { ProviderView } from './ProviderView';

/**
 * /services/[type] — two pages share the segment, as on the site: a service
 * type slug ("fixing-installation") is the type landing with its sub-category
 * chips; "<name>-<city>-<id>" (or a bare id) is a provider.
 */
export function ServicesSlugScreen() {
  const params = useLocalSearchParams<{ type?: string | string[] }>();
  const target = resolveServiceSegment(params.type);
  return (
    <VerticalGate vertical="services">
      {target.kind === 'provider' ? <ProviderView key={target.id} id={target.id} /> : target.kind === 'type' ? <ServicesBrowse key={target.type} type={target.type} /> : <ServicesNotFound />}
    </VerticalGate>
  );
}

export function ServicesNotFound() {
  const router = useRouter();
  return (
    <Screen header={<StackHeader fallback={appRoutes.services()} />}>
      <EmptyState
        icon="hammer-outline"
        title="We could not find that page"
        message="The link may be old. All the service providers are one tap away."
        actionLabel="Browse services"
        onAction={() => router.replace(href(appRoutes.services()))}
      />
    </Screen>
  );
}
