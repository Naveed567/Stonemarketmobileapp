import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { api } from '@/api';
import { STORAGE_KEYS, secureStorage } from '@/lib/storage';
import { useIsSignedIn } from '@/session';

import type { FeedResponse, ListingDetail, ListingFilters } from './types';

export const FEED_PAGE_SIZE = 12;

const cleanFilters = (filters: ListingFilters) => ({
  q: filters.q?.trim() || undefined,
  city: filters.city || undefined,
  node: filters.node || undefined,
  sort: filters.sort && filters.sort !== 'relevance' ? filters.sort : undefined,
});

export const listingKeys = {
  all: ['listings'] as const,
  feed: (filters: ListingFilters) => ['listings', 'feed', cleanFilters(filters)] as const,
  detail: (id: string, signedIn: boolean) => ['listings', 'detail', id, signedIn] as const,
  cities: ['listings', 'cities'] as const,
};

/**
 * The live stone feed, a page at a time (`GET /api/listings/search` — the same
 * endpoint and ordering as the buyer site's home and search pages).
 */
export const useListingFeed = (filters: ListingFilters, options: { enabled?: boolean } = {}) =>
  useInfiniteQuery({
    queryKey: listingKeys.feed(filters),
    enabled: options.enabled ?? true,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      api.get<FeedResponse>('/api/listings/search', {
        auth: 'none',
        signal,
        query: { ...cleanFilters(filters), page: pageParam, limit: FEED_PAGE_SIZE },
      }),
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });

/** One listing. A signed-in buyer also gets `saved`. */
export const useListing = (id: string | null) => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: listingKeys.detail(id ?? '', signedIn),
    enabled: !!id,
    queryFn: async ({ signal }) =>
      (await api.get<{ listing: ListingDetail }>(`/api/listings/${id}`, { auth: signedIn ? 'buyer' : 'none', signal })).listing,
  });
};

/** Cities that have live listings (the city picker). */
export const useListingCities = () =>
  useQuery({
    queryKey: listingKeys.cities,
    staleTime: 30 * 60_000,
    queryFn: async () => (await api.get<{ cities?: string[] }>('/api/listings/cities', { auth: 'none' })).cities ?? [],
  });

let visitorId: Promise<string> | null = null;
/** A random, anonymous id for this install — the API uses it to count one view per visitor per 30 minutes. */
const getVisitorId = (): Promise<string> => {
  visitorId ??= (async () => {
    const stored = await secureStorage.get(STORAGE_KEYS.visitorId);
    if (stored) return stored;
    const fresh = `m-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    await secureStorage.set(STORAGE_KEYS.visitorId, fresh);
    return fresh;
  })();
  return visitorId;
};

/**
 * Counts a listing view (`POST /api/stats/view` — the counter behind the
 * seller's "Views"). The buyer site does this from its server proxy; the app
 * posts it directly. Fire-and-forget; the API dedupes and only counts live listings.
 */
export const recordListingView = (listingId: string, vertical: 'stone' = 'stone'): void => {
  void getVisitorId()
    .then((id) => api.post('/api/stats/view', { auth: 'none', body: { vertical, listingId, visitorId: id }, timeoutMs: 8000 }))
    .catch(() => undefined);
};
