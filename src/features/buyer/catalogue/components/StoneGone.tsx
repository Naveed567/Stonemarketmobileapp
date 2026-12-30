import { useRouter } from 'expo-router';

import { StackHeader } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { EmptyState, Screen } from '@/ui';

/** A stone slug that was retired or never existed (the site answers 410). */
export function StoneGone() {
  const router = useRouter();
  return (
    <Screen header={<StackHeader title="Stone" />}>
      <EmptyState
        icon="layers-outline"
        title="This stone is no longer available"
        message="The page was retired or the link is old. Browse every stone with live stock in the rate list, or search by name."
        actionLabel="Open the rate list"
        onAction={() => router.replace(href(appRoutes.rateList))}
        secondaryLabel="Search stone"
        onSecondary={() => router.replace(href(appRoutes.search()))}
      />
    </Screen>
  );
}
