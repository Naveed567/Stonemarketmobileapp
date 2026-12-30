import { Tabs } from 'expo-router';

import { useUnreadNotifications } from '@/features/notifications';
import { tabBadge, tabIcon, useTabScreenOptions } from '@/navigation/tab-options';

/** Seller tabs: Dashboard · Listings · Inquiries · Orders · Account (paths mirror the seller web app's /dashboard/…). */
export default function SellerTabsLayout() {
  const options = useTabScreenOptions();
  const unread = useUnreadNotifications('seller');
  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="index" options={{ title: 'Dashboard', tabBarIcon: tabIcon('grid-outline', 'grid'), ...tabBadge(unread) }} />
      <Tabs.Screen name="listings" options={{ title: 'Listings', tabBarIcon: tabIcon('pricetags-outline', 'pricetags') }} />
      <Tabs.Screen name="inquiries" options={{ title: 'Inquiries', tabBarIcon: tabIcon('chatbubbles-outline', 'chatbubbles') }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarIcon: tabIcon('cube-outline', 'cube') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: tabIcon('person-outline', 'person') }} />
    </Tabs>
  );
}
