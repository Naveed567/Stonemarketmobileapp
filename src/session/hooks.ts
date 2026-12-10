import { useQuery } from '@tanstack/react-query';

import { api } from '@/api';

import { privateKey } from './actions';
import type { Role, Session, SessionUser } from './session.logic';
import { useSessionStore } from './store';

/** The active side of the app: 'buyer' | 'seller'. */
export const useMode = (): Role => useSessionStore((s) => s.mode);

/** The session of a role (default: the active mode's), or null when signed out. */
export const useSession = (role?: Role): Session | null => useSessionStore((s) => s.sessions[role ?? s.mode]);

export const useIsSignedIn = (role?: Role): boolean => !!useSession(role);

/**
 * The signed-in user of a role, kept fresh from `GET /api/auth/me`. Until the
 * request answers (or while offline) the stored snapshot is returned, so
 * account screens never flash empty.
 */
export const useMe = (role?: Role) => {
  const mode = useMode();
  const target = role ?? mode;
  const session = useSession(target);
  const query = useQuery({
    queryKey: privateKey(target, 'me'),
    enabled: !!session,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { user } = await api.get<{ user: SessionUser }>('/api/auth/me', { auth: target });
      useSessionStore.getState().setUser(target, user);
      return user;
    },
  });
  const user: SessionUser | null = session ? (query.data ?? session.user) : null;
  return { user, isSignedIn: !!session, isRefreshing: query.isFetching, refetch: query.refetch, error: query.error };
};
