import { VerticalGate } from '@/features/buyer/kit';

import { SupplyBrowse } from '../components/SupplyBrowse';

/** /supplies — tools, consumables and accessories for the stone trade: group blocks, search, filters (from the URL's query too), the feed. */
export function SuppliesLandingScreen() {
  return (
    <VerticalGate vertical="supplies">
      <SupplyBrowse
        title="Supplies"
        intro="Blades, segments, polishing pads, adhesives, sealers, fixings and safety gear for marble and granite work — new, with the brand and where it is made on every item."
      />
    </VerticalGate>
  );
}
