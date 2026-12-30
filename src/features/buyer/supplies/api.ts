import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { usePagedFeed } from '@/features/buyer/kit';
import { privateKey, useIsSignedIn } from '@/session';

import type { SupplyInquiryBody } from './model';
import type { SupplyDetail, SupplyFeed, SupplyInquiry, SupplyInquiryCreated, SupplySitemap } from './types';

export const SUPPLIES_PAGE_SIZE = 12;
/** A buyer thread is re-read this often while its screen is in front. */
export const SUPPLY_THREAD_POLL_MS = 20_000;

export const suppliesKeys = {
  all: ['supplies'] as const,
  feed: (query: Record<string, string>) => ['supplies', 'feed', query] as const,
  sitemap: ['supplies', 'sitemap'] as const,
  detail: (id: string) => ['supplies', 'detail', id] as const,
  /** Every inquiry list / thread of the buyer (all sections) — invalidated after a new inquiry. */
  inquiries: () => privateKey('buyer', 'inquiries'),
  inquiry: (id: string) => privateKey('buyer', 'inquiries', 'supplies', id),
};

/** The live supplies feed, a page at a time (`GET /api/supplies/feed`; default order = priced first, then newest). */
export const useSupplyFeed = (query: Record<string, string>) =>
  usePagedFeed<SupplyFeed>(suppliesKeys.feed(query), (page, signal) => api.get<SupplyFeed>('/api/supplies/feed', { auth: 'none', signal, query: { ...query, page, limit: SUPPLIES_PAGE_SIZE } }));

/** Group / category counts and the brand, city and seller-country facets (`GET /api/supplies/sitemap`). */
export const useSuppliesSitemap = () =>
  useQuery({
    queryKey: suppliesKeys.sitemap,
    staleTime: 10 * 60_000,
    queryFn: async ({ signal }): Promise<SupplySitemap> => {
      const d = await api.get<Partial<SupplySitemap>>('/api/supplies/sitemap', { auth: 'none', signal });
      return {
        total: d.total ?? d.listings?.length ?? 0,
        listings: d.listings ?? [],
        categories: d.categories ?? [],
        groups: d.groups ?? [],
        cities: d.cities ?? [],
        countries: d.countries ?? [],
        brands: d.brands ?? [],
      };
    },
  });

/** One item with its related rows (`GET /api/supplies/item/:id`). */
export const useSupply = (id: string | null) =>
  useQuery({
    queryKey: suppliesKeys.detail(id ?? ''),
    enabled: !!id,
    queryFn: async ({ signal }): Promise<SupplyDetail> => {
      const data = await api.get<{ listing: SupplyDetail['listing']; related?: Partial<SupplyDetail['related']> }>(`/api/supplies/item/${id}`, { auth: 'none', signal });
      return { listing: data.listing, related: { fromSeller: data.related?.fromSeller ?? [], similar: data.related?.similar ?? [] } };
    },
  });

/** `POST /api/supplies/inquiries` — signed in, or as a guest with name + phone in the body. */
export const useSendSupplyInquiry = () => {
  const signedIn = useIsSignedIn('buyer');
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SupplyInquiryBody) => api.post<SupplyInquiryCreated>('/api/supplies/inquiries', { auth: signedIn ? 'buyer' : 'none', body }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: suppliesKeys.inquiries() }),
  });
};

/** A supplies inquiry thread of the signed-in buyer (`GET /api/supplies/inquiries/:id`); polls while `live` (the screen is focused). */
export const useSupplyInquiry = (id: string | null, live: boolean) => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: suppliesKeys.inquiry(id ?? ''),
    enabled: signedIn && !!id,
    refetchInterval: live ? SUPPLY_THREAD_POLL_MS : false,
    queryFn: async ({ signal }) => (await api.get<{ inquiry: SupplyInquiry }>(`/api/supplies/inquiries/${id}`, { auth: 'buyer', signal })).inquiry,
  });
};

/** `POST /api/supplies/inquiries/:id/messages` — refused (400) once the inquiry is won / lost. */
export const useSendSupplyMessage = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.post(`/api/supplies/inquiries/${id}/messages`, { auth: 'buyer', body: { body } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: suppliesKeys.inquiry(id) });
      void queryClient.invalidateQueries({ queryKey: suppliesKeys.inquiries() });
    },
  });
};
