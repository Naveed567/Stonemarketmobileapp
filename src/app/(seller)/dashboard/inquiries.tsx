import { ComingSoon } from '@/features/common/ComingSoon';
import { TabHeader } from '@/features/common/TabHeader';
import { webUrl } from '@/navigation/links';
import { Screen } from '@/ui';

/** Inquiries shared with the seller — M3 (`/api/inquiries`, threads open once StoneMarket forwards them). */
export default function SellerInquiriesRoute() {
  return (
    <Screen edges={['top']} padded={false} header={<TabHeader title="Inquiries" />}>
      <ComingSoon
        icon="chatbubbles-outline"
        title="Inquiries from buyers"
        message="StoneMarket shares buyer inquiries with you once they are checked. You will answer them here."
        points={['A notification when an inquiry is shared with you', 'Reply to StoneMarket from the thread', 'See which listing each inquiry is about']}
        webUrl={webUrl('seller', '/dashboard/inquiries')}
        webLabel="Open inquiries on the web"
      />
    </Screen>
  );
}
