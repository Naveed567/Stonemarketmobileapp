import { useRouter } from 'expo-router';

import { href } from '@/navigation/links';
import { homeFor } from '@/navigation/route-map';
import { useMode } from '@/session';
import { EmptyState, Screen } from '@/ui';

/** A link the app has no screen for. */
export default function NotFoundRoute() {
  const router = useRouter();
  const mode = useMode();
  return (
    <Screen mode="fixed" padded contentStyle={{ justifyContent: 'center' }}>
      <EmptyState
        icon="compass-outline"
        title="We could not find that page"
        message="The link may be old, or the page is not in the app yet."
        actionLabel="Go to the start"
        onAction={() => router.replace(href(homeFor(mode)))}
      />
    </Screen>
  );
}
