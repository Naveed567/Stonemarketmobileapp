import { ApiError, api } from '@/api';
import { queryClient } from '@/api/query-client';
import { logger } from '@/lib/logger';
import { pushToken } from '@/lib/push-token';

import { ROLES, needsRefresh, signInOutcome, type Role, type SessionUser } from './session.logic';
import { sessionState } from './store';

/** What every sign-in route answers (`token` is added by the API for `x-client: mobile`). */
export interface AuthResponse {
  success?: boolean;
  user: SessionUser;
  token?: string;
  /** `register` claimed a guest-inquiry account (earlier inquiries stay attached). */
  claimed?: boolean;
}

/**
 * Query keys of anything that belongs to one signed-in account start with
 * `['private', role, …]` — signing out drops them all in one go.
 */
export const privateKey = (role: Role, ...rest: readonly unknown[]) => ['private', role, ...rest] as const;

/**
 * Stores the session a sign-in route returned and brings that mode to the
 * front. Throws an ApiError with a user-facing message when the answer cannot
 * be used (no token = an API that predates the mobile app; an admin account).
 */
export const completeSignIn = (response: AuthResponse, expected: Role): { role: Role; switched: boolean } => {
  const outcome = signInOutcome(response?.user, expected);
  if (!outcome.ok) throw new ApiError({ kind: 'http', status: 403, message: outcome.message });
  if (!response.token)
    throw new ApiError({ kind: 'parse', message: 'This server is not ready for the mobile app yet. Please try again later.' });
  const state = sessionState();
  state.setSession(outcome.role, response.token, response.user);
  state.setMode(outcome.role);
  if (!state.welcomed) state.setWelcomed(true);
  queryClient.setQueryData(privateKey(outcome.role, 'me'), response.user);
  return { role: outcome.role, switched: outcome.switched };
};

/** Signs one role out: tells the API (best effort), then forgets the session and its cached data. */
export const signOut = async (role: Role): Promise<void> => {
  const session = sessionState().sessions[role];
  if (session) {
    try {
      // `deviceToken` makes the API forget this phone's push token for the account.
      const deviceToken = pushToken.get();
      await api.post('/api/auth/logout', { token: session.token, timeoutMs: 6000, body: deviceToken ? { deviceToken } : undefined });
    } catch (e) {
      logger.debug('logout request failed — signing out locally', { error: String(e) });
    }
  }
  forgetSession(role);
};

/** Local sign-out (also used when the API answers 401 for this session). */
export const forgetSession = (role: Role): void => {
  sessionState().clearSession(role);
  queryClient.removeQueries({ queryKey: privateKey(role) });
};

/**
 * Sliding session: on app start, a token older than a day is exchanged for a
 * fresh one (`POST /api/auth/refresh`, bearer → `{ token }`). 401 = the
 * session ended on the server (password change, sign-out everywhere) → signed
 * out locally. Any other failure (offline, an API without the route yet)
 * keeps the current token.
 */
export const refreshStaleSessions = async (now: number = Date.now()): Promise<void> => {
  await Promise.all(
    ROLES.map(async (role) => {
      const session = sessionState().sessions[role];
      if (!session || !needsRefresh(session, now)) return;
      try {
        const res = await api.post<{ token?: string }>('/api/auth/refresh', { token: session.token, timeoutMs: 10_000 });
        // Only replace the token if this is still the same session.
        if (res?.token && sessionState().sessions[role]?.token === session.token) sessionState().setToken(role, res.token);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          if (sessionState().sessions[role]?.token === session.token) forgetSession(role);
        } else logger.debug(`session refresh skipped for ${role}`, { error: String(e) });
      }
    }),
  );
};
