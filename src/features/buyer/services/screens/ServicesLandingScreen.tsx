import { VerticalGate } from '@/features/buyer/kit';

import { ServicesBrowse } from '../components/ServicesBrowse';

/** /services — the services landing: type chips, city + sort, the providers feed. */
export function ServicesLandingScreen() {
  return (
    <VerticalGate vertical="services">
      <ServicesBrowse />
    </VerticalGate>
  );
}
