import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { CatalogVertical } from '@shared/catalog-schema';

import { api } from '@/api';
import { usePagedFeed, type FeedPage } from '@/features/buyer/kit';
import { catalogKeys } from '@/features/catalog/api';
import type { FeedResponse } from '@/features/listings/types';

import type { CalcListing } from './calculator';
import type { Combo } from './landing';
import { hubResolution, type HubResolution, type ResolveResponse } from './resolve';
import { categoryFeedRequest } from './targets';
import type { ColourHub, RateList, SectionFeedItem, SectionFeedPage, StoneCityHub, StoneHub } from './types';

const TEN_MIN = 10 * 60_000;

/** Public, account-free data: keys start with 'stones' / 'catalogue'. */
export const catalogueKeys = {
  resolve: (slug: string) => ['stones', 'resolve', slug] as const,
  hub: (slug: string) => ['stones', 'hub', slug] as const,
  city: (slug: string, city: string) => ['stones', 'city', slug, city] as const,
  colour: (category: string, colour: string) => ['stones', 'colour', category, colour] as const,
  rateList: ['stones', 'rate-list'] as const,
  combos: ['listings', 'combos'] as const,
  calculator: ['listings', 'calculator'] as const,
  inCity: (category: string, city: string) => ['stones', 'in-city', category, city] as const,
  landing: (category: string, city: string) => ['listings', 'landing', category, city] as const,
  sectionFeed: (vertical: CatalogVertical, slug: string) => ['catalogue', 'feed', vertical, slug] as const,
};

/** Pull-to-refresh for anything that shows catalogue counts. */
export const useRefreshCatalog = (): (() => Promise<unknown>) => {
  const client = useQueryClient();
  return useCallback(() => client.refetchQueries({ queryKey: catalogKeys.tree }), [client]);
};

/**
 * What the slug is: canonical, an alias of another stone, or gone
 * (`GET /api/stones/:slug/resolve` — it also creates the stub of a live stone
 * that has no profile yet, so a live stone never reads "gone").
 */
export const useStoneResolution = (slug: string | null) => {
  const query = useQuery({
    queryKey: catalogueKeys.resolve(slug ?? ''),
    enabled: !!slug,
    staleTime: 60_000,
    queryFn: ({ signal }) => api.get<ResolveResponse>(`/api/stones/${slug}/resolve`, { auth: 'none', signal }),
  });
  const resolution: HubResolution | null = !slug ? { kind: 'gone' } : query.data ? hubResolution(slug, query.data) : null;
  return { resolution, query };
};

/** The hub of a CANONICAL slug. */
export const useStoneHub = (slug: string | null) =>
  useQuery({
    queryKey: catalogueKeys.hub(slug ?? ''),
    enabled: !!slug,
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) => api.get<StoneHub>(`/api/stones/${slug}`, { auth: 'none', signal }),
  });

/** One stone in one base city. 404 = no stock there. */
export const useStoneCity = (slug: string | null, citySlug: string | null) =>
  useQuery({
    queryKey: catalogueKeys.city(slug ?? '', citySlug ?? ''),
    enabled: !!slug && !!citySlug,
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) => api.get<StoneCityHub>(`/api/stones/${slug}/city/${citySlug}`, { auth: 'none', signal }),
  });

/** Stones of one category and colour that have stock. 404 = unknown category / colour. */
export const useColourHub = (category: string | null, colour: string | null) =>
  useQuery({
    queryKey: catalogueKeys.colour(category ?? '', colour ?? ''),
    enabled: !!category && !!colour,
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) => api.get<ColourHub>(`/api/stones/colour/${category}/${colour}`, { auth: 'none', signal }),
  });

/** The monthly rate list (the API caches it 5 min; the site revalidates every 10). */
export const useRateList = (options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: catalogueKeys.rateList,
    enabled: options.enabled ?? true,
    staleTime: TEN_MIN,
    queryFn: ({ signal }) => api.get<RateList>('/api/stones/rate-list', { auth: 'none', signal, timeoutMs: 30_000 }),
  });

/** Category × city pairs that have live listings (`combos` of the listings sitemap) — the landings' cross-links. */
export const useLandingCombos = (options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: catalogueKeys.combos,
    enabled: options.enabled ?? true,
    staleTime: TEN_MIN,
    queryFn: async ({ signal }) => (await api.get<{ combos?: Combo[] }>('/api/listings/sitemap', { auth: 'none', signal, timeoutMs: 30_000 })).combos ?? [],
  });

/** A stone category in one city (`GET /api/listings/search?category=&city=` — what the site's landing reads). */
export const useLandingFeed = (category: string | null, city: string | null) =>
  usePagedFeed(
    catalogueKeys.landing(category ?? '', city ?? ''),
    (page, signal) => api.get<FeedResponse>('/api/listings/search', { auth: 'none', signal, query: { category: category ?? undefined, city: city ?? undefined, page, limit: 24 } }),
    { enabled: !!category && !!city },
  );

type RawFeed = FeedPage & { listings?: SectionFeedItem[]; providers?: SectionFeedItem[] };

/** The grid of a machinery / furniture / blocks / services node that the category screen owns. */
export const useSectionFeed = (vertical: CatalogVertical, slug: string, options: { enabled?: boolean } = {}) =>
  usePagedFeed<SectionFeedPage>(
    catalogueKeys.sectionFeed(vertical, slug),
    async (page, signal) => {
      const req = categoryFeedRequest(vertical, slug, page);
      if (!req) return { page: 1, total: 0, hasMore: false, items: [] };
      const raw = await api.get<RawFeed>(req.path, { auth: 'none', signal, query: req.params });
      return { page: raw.page ?? page, total: raw.total ?? 0, hasMore: !!raw.hasMore, items: raw[req.listKey] ?? [] };
    },
    { enabled: options.enabled ?? true, staleTime: 5 * 60_000 },
  );

/**
 * "Tell me when it's back" on a hub without stock (`POST /api/stones/:slug/notify`
 * `{ phone, name? }` → 201 `{ id }`; 5 an hour per connection). The honeypot
 * field `website` is never sent by the app.
 */
export const useStoneNotify = (slug: string) =>
  useMutation({
    mutationFn: (body: { phone: string; name?: string }) => api.post<{ id: string }>(`/api/stones/${slug}/notify`, { auth: 'none', body }),
  });

/** Stone hubs of a category with live stock in one city, busiest first (`GET /api/stones/in-city`) — "Popular marble in Lahore". */
export const useStonesInCity = (category: string | null, city: string | null) =>
  useQuery({
    queryKey: catalogueKeys.inCity(category ?? '', city ?? ''),
    enabled: !!category && !!city,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) =>
      (await api.get<{ hubs?: { slug: string; name: string; count: number }[] }>('/api/stones/in-city', { auth: 'none', signal, query: { category: category ?? undefined, city: city ?? undefined } })).hubs ?? [],
  });

/** The stones the cost calculator prices with (`GET /api/listings/calculator` — up to 500 live listings, priced first; cached 5 min like the site). */
export const useCalculatorListings = () =>
  useQuery({
    queryKey: catalogueKeys.calculator,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => (await api.get<{ listings?: CalcListing[] }>('/api/listings/calculator', { auth: 'none', signal, timeoutMs: 30_000 })).listings ?? [],
  });
