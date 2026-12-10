import { ComingSoon } from '@/features/common/ComingSoon';
import { TabHeader } from '@/features/common/TabHeader';
import { webUrl } from '@/navigation/links';
import { Screen } from '@/ui';

/** The seller's orders — M3 (`/api/orders`, status timeline, dispatch proof). */
export default function SellerOrdersRoute() {
  return (
    <Screen edges={['top']} padded={false} header={<TabHeader title="Orders" />}>
      <ComingSoon
        icon="cube-outline"
        title="Your orders"
        message="Every confirmed order, with what was agreed and where it stands."
        points={['See quantity, price and delivery details', 'Follow each order to delivery and settlement', 'Add dispatch proof from your camera']}
        webUrl={webUrl('seller', '/dashboard/orders')}
        webLabel="Open orders on the web"
      />
    </Screen>
  );
}
