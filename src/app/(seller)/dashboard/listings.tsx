import { ComingSoon } from '@/features/common/ComingSoon';
import { TabHeader } from '@/features/common/TabHeader';
import { webUrl } from '@/navigation/links';
import { Screen } from '@/ui';

/** The seller's listings — M3 (`/api/listings/mine`, the product-type-first form, photo + TUS video upload). */
export default function SellerListingsRoute() {
  return (
    <Screen edges={['top']} padded={false} header={<TabHeader title="Listings" />}>
      <ComingSoon
        icon="pricetags-outline"
        title="Your listings"
        message="Create and manage your listings from your phone — photos and video straight from the camera."
        points={['Add a listing in a few steps', 'Film the stone and upload it in the background', 'See views and inquiries for each listing']}
        webUrl={webUrl('seller', '/dashboard/listings')}
        webLabel="Manage listings on the web"
      />
    </Screen>
  );
}
