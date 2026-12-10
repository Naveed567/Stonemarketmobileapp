import { useCallback, useState } from 'react';
import { RefreshControl, type RefreshControlProps } from 'react-native';

import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme';

/**
 * Pull-to-refresh state for a query: the spinner shows only for a pull the
 * user made (not for background refetches).
 *
 *   const refresh = usePullToRefresh(query.refetch);
 *   <FlashList refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} … />
 */
export const usePullToRefresh = (refetch: () => Promise<unknown>): { refreshing: boolean; onRefresh: () => void } => {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    haptic('light');
    setRefreshing(true);
    void refetch().finally(() => setRefreshing(false));
  }, [refetch]);
  return { refreshing, onRefresh };
};

/** RefreshControl in the brand colours — for ScrollView-based screens (`<Screen refreshControl={…}>`). */
export function AppRefreshControl(props: RefreshControlProps) {
  const t = useTheme();
  return <RefreshControl tintColor={t.colors.brand} colors={[t.colors.brand]} progressBackgroundColor={t.colors.surface} {...props} />;
}
