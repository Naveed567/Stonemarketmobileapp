import { ComingSoon, SignInPrompt } from '@/features/common/ComingSoon';
import { TabHeader } from '@/features/common/TabHeader';
import { webUrl } from '@/navigation/links';
import { useIsSignedIn } from '@/session';
import { Screen } from '@/ui';

/** Saved listings — M2 (`GET /api/listings/saved/mine`, save / unsave from cards and the detail page). */
export default function SavedRoute() {
  const signedIn = useIsSignedIn('buyer');
  return (
    <Screen edges={['top']} padded={false} header={<TabHeader title="Saved" />}>
      {signedIn ? (
        <ComingSoon
          icon="heart-outline"
          title="Your saved listings"
          message="The stone you save on the website is in your account. It will show here in the next update."
          points={['Save a listing with one tap', 'Compare prices side by side', 'Send an inquiry from your saved list']}
          webUrl={webUrl('buyer', '/saved')}
          webLabel="See saved listings on the website"
        />
      ) : (
        <SignInPrompt role="buyer" icon="heart-outline" title="Keep the stone you like" message="Sign in to save listings and find them again on any device." />
      )}
    </Screen>
  );
}
