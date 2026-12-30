import { Redirect, Tabs } from 'expo-router';

import { href } from '@/navigation/links';
import { useUnreadNotifications } from '@/features/notifications';
import { appRoutes } from '@/navigation/route-map';
import { tabBadge, tabIcon, useTabScreenOptions } from '@/navigation/tab-options';
import { useMode, useSession, useSessionStore } from '@/session';

/**
 * Buyer side: Home · Search · Saved · Inquiries · Account. Open to guests —
 * tabs that need an account show a sign-in prompt instead of redirecting.
 */
export default function BuyerLayout() {
  const options = useTabScreenOptions();
  const welcomed = useSessionStore((s) => s.welcomed);
  const mode = useMode();
  const sellerSession = useSession('seller');
  const unread = useUnreadNotifications('buyer');

  if (!welcomed) return <Redirect href={href(appRoutes.welcome)} />;
  // The app was left in Seller mode: open on the seller side.
  if (mode === 'seller' && sellerSession) return <Redirect href={href(appRoutes.sellerHome)} />;

  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home-outline', 'home'), ...tabBadge(unread) }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: tabIcon('search-outline', 'search') }} />
      <Tabs.Screen name="saved" options={{ title: 'Saved', tabBarIcon: tabIcon('heart-outline', 'heart') }} />
      <Tabs.Screen name="inquiries" options={{ title: 'Inquiries', tabBarIcon: tabIcon('chatbubbles-outline', 'chatbubbles') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: tabIcon('person-outline', 'person') }} />
    </Tabs>
  );
}
