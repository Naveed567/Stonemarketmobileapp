import { useLocalSearchParams } from 'expo-router';

import { VerticalGate } from '@/features/buyer/kit';

import { FurnitureBrowse } from '../components/FurnitureBrowse';
import { filtersFromParams } from '../model';

/** /furniture — the furniture & decor landing: category chips, own search, filters, the feed. */
export function FurnitureLandingScreen() {
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  return (
    <VerticalGate vertical="furniture">
      <FurnitureBrowse
        title="Furniture & decor"
        intro="Tables, vanity tops, basins, fountains, planters and wall art — ready-made in marble, onyx and granite by the same verified sellers. Ordered through StoneMarket: 50% advance, balance on delivery, buyer guarantee."
        initialFilters={filtersFromParams(params)}
      />
    </VerticalGate>
  );
}
