import { configureApi } from '@/api';
import { restoreQueryCache } from '@/api/persist';
import { queryClient } from '@/api/query-client';
import { env } from '@/config/env';
import { showToast } from '@/ui/toast-store';

import { forgetSession, refreshStaleSessions } from './actions';
import { sessionState, useSessionStore } from './store';

let started: Promise<void> | null = null;

/**
 * Runs once at launch, before the first screen: points the API client at the
 * configured server, restores the stored sessions and mode, then refreshes
 * old tokens in the background.
 */
export const bootstrapApp = (): Promise<void> => {
  started ??= (async () => {
    configureApi({
      baseUrl: env.apiUrl,
      appVersion: env.appVersion,
      platform: env.platform,
      getToken: (auth) => {
        const { sessions, mode } = sessionState();
        const role = auth === 'active' ? mode : auth;
        const session = sessions[role];
        return session ? { token: session.token, role } : null;
      },
      onUnauthorized: ({ token, role }) => {
        // Ignore a late 401 for a token that has already been replaced.
        if (sessionState().sessions[role]?.token !== token) return;
        forgetSession(role);
        showToast({ kind: 'info', message: 'Your session ended. Please sign in again.' });
      },
    });
    // The last public data (feed, catalogue, config) is back before the first screen — the app opens offline.
    await Promise.all([useSessionStore.getState().hydrate(), restoreQueryCache(queryClient, env.appVersion)]);
    void refreshStaleSessions();
  })();
  return started;
};
