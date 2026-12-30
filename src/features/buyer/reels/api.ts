import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';

import { api } from '@/api';
import type { PublicListing } from '@/features/listings/types';

import { addSignal, reelsQuery, type ReelSignal, type TasteEntry } from './model';

/** `GET /api/recommend/reels` — one page of the ranked video feed. */
export interface ReelsPage {
  algo: string;
  basis: string;
  sort?: string;
  /** Videos passing the filters. */
  matched: number;
  hasMore: boolean;
  listings: PublicListing[];
}

export const reelKeys = {
  feed: (city: string | null, startId: string | null) => ['reels', 'feed', city ?? '', startId ?? ''] as const,
};

/**
 * What this buyer likes in reels. The site keeps it in localStorage; here it
 * lives in memory for the app session (the encrypted store holds < 2 KB values)
 * — nothing is stored per visitor on the server either way.
 */
let taste: TasteEntry[] = [];

export const recordReelSignal = (id: string, signal: ReelSignal): void => {
  taste = addSignal(taste, id, signal, Date.now());
};

/**
 * The reels feed. Paging is by `exclude` (everything already shown), not page
 * numbers, so every page is ranked with the taste as it is NOW. Never refetched
 * in place — the ranking is personal; "refresh" = `resetQueries` on the key.
 * `startId` (the listing the buyer came from) is excluded: the screen shows it first.
 */
export const useReelsFeed = (city: string | null, startId: string | null, options: { enabled?: boolean } = {}) => {
  const queryClient = useQueryClient();
  const queryKey = reelKeys.feed(city, startId);
  return useInfiniteQuery({
    queryKey,
    enabled: options.enabled ?? true,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    initialPageParam: 1,
    queryFn: ({ signal }) => {
      const loaded = queryClient.getQueryData<InfiniteData<ReelsPage>>(queryKey)?.pages ?? [];
      const shown = [...(startId ? [startId] : []), ...loaded.flatMap((p) => p.listings.map((l) => l.id))];
      return api.get<ReelsPage>('/api/recommend/reels', { auth: 'none', signal, query: reelsQuery({ city, taste, shown, now: Date.now() }) });
    },
    getNextPageParam: (last: ReelsPage, pages: ReelsPage[]) => (last.hasMore && last.listings.length ? pages.length + 1 : undefined),
  });
};
