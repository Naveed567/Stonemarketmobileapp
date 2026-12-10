import { ComingSoon, SignInPrompt } from '@/features/common/ComingSoon';
import { TabHeader } from '@/features/common/TabHeader';
import { webUrl } from '@/navigation/links';
import { useIsSignedIn } from '@/session';
import { Screen } from '@/ui';

/** Inquiries and their threads — M2 (`/api/inquiries`, plus the furniture / supplies / services variants). */
export default function InquiriesRoute() {
  const signedIn = useIsSignedIn('buyer');
  return (
    <Screen edges={['top']} padded={false} header={<TabHeader title="Inquiries" />}>
      {signedIn ? (
        <ComingSoon
          icon="chatbubbles-outline"
          title="Your inquiries"
          message="Inquiries you send are handled by the StoneMarket team. The conversations will show here in the next update."
          points={['Send an inquiry from any listing', 'Chat with StoneMarket about price and delivery', 'Follow your orders step by step']}
          webUrl={webUrl('buyer', '/inquiries')}
          webLabel="See your inquiries on the website"
        />
      ) : (
        <SignInPrompt
          role="buyer"
          icon="chatbubbles-outline"
          title="Follow your inquiries"
          message="Sign in to see the inquiries you sent and the answers from StoneMarket."
        />
      )}
    </Screen>
  );
}
