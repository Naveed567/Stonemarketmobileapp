import { useLocalSearchParams } from 'expo-router';

import { VerticalGate } from '@/features/buyer/kit';

import { ServicesBrowse } from '../components/ServicesBrowse';
import { resolveServiceSub } from '../model';
import { ServicesNotFound } from './ServicesSlugScreen';

/** /services/[type]/[sub] — one sub-category of one service type, with the city filter. */
export function ServicesSubScreen() {
  const params = useLocalSearchParams<{ type?: string | string[]; sub?: string | string[] }>();
  const target = resolveServiceSub(params.type, params.sub);
  return <VerticalGate vertical="services">{target ? <ServicesBrowse key={`${target.type}/${target.sub.key}`} type={target.type} sub={target.sub.key} /> : <ServicesNotFound />}</VerticalGate>;
}
