import { useQuery } from '@tanstack/react-query';

import { api } from '@/api';

import { env } from './env';
import {
  DEFAULT_MOBILE_CONFIG,
  normalizeMobileConfig,
  updateStateFor,
  visibleVerticals,
  type LiveCounts,
  type MobileConfig,
  type MobileFlags,
  type UpdateState,
  type VerticalVisibility,
} from './mobile-config';

export const configKeys = {
  mobile: ['mobile-config'] as const,
  liveVerticals: ['live-verticals'] as const,
};

/**
 * Remote config. Never throws and never blocks the UI: while loading, or when
 * the endpoint is missing or unreachable, the safe defaults apply.
 */
export const useMobileConfig = (): { config: MobileConfig; isLoaded: boolean } => {
  const query = useQuery({
    queryKey: configKeys.mobile,
    queryFn: async () => {
      try {
        return normalizeMobileConfig(await api.get('/api/mobile/config', { auth: 'none', timeoutMs: 8000 }));
      } catch {
        return DEFAULT_MOBILE_CONFIG;
      }
    },
    staleTime: 10 * 60_000,
    gcTime: Infinity,
    retry: false,
  });
  return { config: query.data ?? DEFAULT_MOBILE_CONFIG, isLoaded: query.isFetched };
};

/** Feature flags from the remote config (all vertical flags false until it loads). */
export const useFlags = (): MobileFlags => useMobileConfig().config.flags;

/** `required` → the root layout shows the force-update screen instead of the app. */
export const useUpdateState = (): UpdateState => {
  const { config } = useMobileConfig();
  return updateStateFor(config, env.platform, env.appVersion);
};

/** Live item counts per section (`GET /api/stats/live-verticals`). */
export const useLiveVerticals = (): LiveCounts | null => {
  const query = useQuery({
    queryKey: configKeys.liveVerticals,
    queryFn: async () => (await api.get<{ live?: LiveCounts }>('/api/stats/live-verticals', { auth: 'none' })).live ?? {},
    staleTime: 5 * 60_000,
  });
  return query.data ?? null;
};

/** Which sections to show in menus and doors (flag on AND ≥ 1 live item; stone always). */
export const useVisibleVerticals = (): VerticalVisibility => visibleVerticals(useFlags(), useLiveVerticals());
