import NetInfo from '@react-native-community/netinfo';
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';

import { retryDelay, shouldRetryQuery } from './retry';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      retry: shouldRetryQuery,
      retryDelay,
      refetchOnReconnect: true,
      refetchOnWindowFocus: true, // "focus" = the app returning to the foreground (wired below)
    },
    mutations: {
      retry: false,
    },
  },
});

let wired = false;

/**
 * Wires TanStack Query to the phone: refetch stale data when the app comes
 * back to the foreground, pause while offline and resume on reconnect.
 * Returns a cleanup function; safe to call twice.
 */
export const setupQueryRuntime = (): (() => void) => {
  if (wired) return () => undefined;
  wired = true;

  const onAppState = (status: AppStateStatus) => focusManager.setFocused(status === 'active');
  const appSub = AppState.addEventListener('change', onAppState);

  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      // isInternetReachable is null until the first probe finishes — treat that as online.
      setOnline(!!state.isConnected && state.isInternetReachable !== false);
    }),
  );

  return () => {
    appSub.remove();
    wired = false;
  };
};
