import type { ComponentProps } from 'react';
import type { Tabs } from 'expo-router';

import { useTheme } from '@/theme';
import { Icon, type IconName } from '@/ui';

type TabScreenOptions = NonNullable<ComponentProps<typeof Tabs>['screenOptions']>;

/** One look for both tab bars: white bar, warm hairline, brand-green active tab, Plus Jakarta labels. */
export const useTabScreenOptions = (): TabScreenOptions => {
  const t = useTheme();
  return {
    headerShown: false,
    tabBarActiveTintColor: t.colors.brand,
    tabBarInactiveTintColor: t.colors.muted,
    tabBarHideOnKeyboard: true,
    tabBarLabelStyle: { fontFamily: t.fonts.semibold, fontSize: 11, marginTop: 2 },
    tabBarStyle: { backgroundColor: t.colors.surface, borderTopColor: t.colors.line, borderTopWidth: 1, elevation: 0 },
    tabBarItemStyle: { paddingTop: 4 },
    sceneStyle: { backgroundColor: t.colors.page },
  };
};

/** Outline icon when idle, filled when the tab is active. */
export const tabIcon = (idle: IconName, active: IconName) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Icon name={focused ? active : idle} size={24} color={focused ? 'brand' : 'muted'} />;
  };
