import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { api } from '@/api';
import { STORAGE_KEYS, secureStorage } from '@/lib/storage';
import { useIsSignedIn } from '@/session';

import type { FeedResponse, ListingDetail, ListingFilters } from './types';

export const FEED_PAGE_SIZE = 12;

const text = (value: string | number | null | undefined): string | undefined => {
  const v = value === null || value === undefined ? '' : String(value).trim();
  return v || undefined;
};
const price = (value: string | number | null | undefined): string | undefined => {
  const n = parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) && n >= 0 ? String(n) : undefined;
};

/** The query string of a feed request: empty values dropped, so equal searches share one cache entry. */
export const cleanFilters = (filters: ListingFilters) => ({
  q: filters.q?.trim() || undefined,
  city: filters.city || undefined,
  node: filters.node || undefined,
  category: text(filters.category),
  application: text(filters.application),
  form: text(filters.form),
  finish: text(filters.finish),
  minPrice: price(filters.minPrice),
  maxPrice: price(filters.maxPrice),
  priceUnit: text(filters.priceUnit),
  type: text(filters.type),
  colour: text(filters.colour),
  sort: filters.sort && filters.sort !== 'relevance' ? filters.sort : undefined,
  fallback: filters.fallback ? '1' : undefined,
});

export const listingKeys = {
  all: ['listings'] as const,
  feed: (filters: ListingFilters) => ['listings', 'feed', cleanFilters(filters)] as const,
  detail: (id: string, signedIn: boolean) => ['listings', 'detail', id, signedIn] as const,
  cities: ['listings', 'cities'] as const,
  count: (filters: ListingFilters) => ['listings', 'count', cleanFilters(filters)] as const,
  productTypes: ['listings', 'product-types'] as const,
  suggest: (q: string) => ['listings', 'suggest', q] as const,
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

/** How many live listings match (the filter sheet's "Show N listings") — one cheap request, no rows kept. */
export const useListingCount = (filters: ListingFilters, options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: listingKeys.count(filters),
    enabled: options.enabled ?? true,
    staleTime: 60_000,
    queryFn: async ({ signal }) =>
      (await api.get<FeedResponse>('/api/listings/search', { auth: 'none', signal, query: { ...cleanFilters(filters), page: 1, limit: 1 } })).total,
  });

/** Product types with at least one live listing (`GET /api/listings/product-types`) — the filter offers only these beyond the four forms. */
export const useLiveProductTypes = () =>
  useQuery({
    queryKey: listingKeys.productTypes,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => (await api.get<{ types?: string[] }>('/api/listings/product-types', { auth: 'none', signal })).types ?? [],
  });

/** Stone-name autocomplete (`GET /api/listings/suggest?q=`, from two characters). */
export const useListingSuggestions = (q: string) => {
  const term = q.trim();
  return useQuery({
    queryKey: listingKeys.suggest(term),
    enabled: term.length >= 2,
    staleTime: 60_000,
    queryFn: async ({ signal }) => (await api.get<{ suggestions?: string[] }>('/api/listings/suggest', { auth: 'none', signal, query: { q: term } })).suggestions ?? [],
  });
};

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
