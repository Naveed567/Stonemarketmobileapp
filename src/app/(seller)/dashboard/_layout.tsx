import { Tabs } from 'expo-router';

import { tabIcon, useTabScreenOptions } from '@/navigation/tab-options';

/** Seller tabs: Dashboard · Listings · Inquiries · Orders · Account (paths mirror the seller web app's /dashboard/…). */
export default function SellerTabsLayout() {
  const options = useTabScreenOptions();
  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="index" options={{ title: 'Dashboard', tabBarIcon: tabIcon('grid-outline', 'grid') }} />
      <Tabs.Screen name="listings" options={{ title: 'Listings', tabBarIcon: tabIcon('pricetags-outline', 'pricetags') }} />
      <Tabs.Screen name="inquiries" options={{ title: 'Inquiries', tabBarIcon: tabIcon('chatbubbles-outline', 'chatbubbles') }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarIcon: tabIcon('cube-outline', 'cube') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: tabIcon('person-outline', 'person') }} />
    </Tabs>
  );
}
