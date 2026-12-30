import { VerticalGate } from '@/features/buyer/kit';

import { MachineryBrowse } from '../components/MachineryBrowse';

/** /machinery — the machinery landing: category tiles, search, filters (from the URL's query too), the feed. */
export function MachineryLandingScreen() {
  return (
    <VerticalGate vertical="machinery">
      <MachineryBrowse title="Machinery" intro="Bridge saws, polishing lines, CNC, block cutters — new and used, from Pakistan and abroad." />
    </VerticalGate>
  );
}
