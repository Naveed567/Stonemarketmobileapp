import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { usePagedFeed } from '@/features/buyer/kit';
import { privateKey, useIsSignedIn } from '@/session';

import type { FurnitureFeedQuery, FurnitureInquiryBody } from './model';
import type { FurnitureDetail, FurnitureFeed, FurnitureInquiry, FurnitureInquiryCreated, FurnitureSitemap } from './types';

export const FURNITURE_PAGE_SIZE = 12;
/** A buyer thread is re-read this often while its screen is in front. */
export const THREAD_POLL_MS = 20_000;

export const furnitureKeys = {
  all: ['furniture'] as const,
  feed: (query: FurnitureFeedQuery) => ['furniture', 'feed', query] as const,
  sitemap: ['furniture', 'sitemap'] as const,
  detail: (id: string) => ['furniture', 'detail', id] as const,
  /** Every inquiry list / thread of the buyer (all sections) — invalidated after a new inquiry. */
  inquiries: () => privateKey('buyer', 'inquiries'),
  inquiry: (id: string) => privateKey('buyer', 'inquiries', 'furniture', id),
};

/** The live furniture feed, a page at a time (`GET /api/furniture/feed`; cheapest-ranked first, then newest — the API has one order). */
export const useFurnitureFeed = (query: FurnitureFeedQuery) =>
  usePagedFeed<FurnitureFeed>(furnitureKeys.feed(query), (page, signal) => api.get<FurnitureFeed>('/api/furniture/feed', { auth: 'none', signal, query: { ...query, page, limit: FURNITURE_PAGE_SIZE } }));

/** Category counts, cities and category × city combinations of the live pieces. */
export const useFurnitureSitemap = () =>
  useQuery({
    queryKey: furnitureKeys.sitemap,
    staleTime: 10 * 60_000,
    queryFn: ({ signal }) => api.get<FurnitureSitemap>('/api/furniture/sitemap', { auth: 'none', signal }),
  });

/** One piece with its related rows ("more from this seller", "similar"). */
export const useFurniturePiece = (id: string | null) =>
  useQuery({
    queryKey: furnitureKeys.detail(id ?? ''),
    enabled: !!id,
    queryFn: async ({ signal }): Promise<FurnitureDetail> => {
      const data = await api.get<Partial<FurnitureDetail> & { listing: FurnitureDetail['listing'] }>(`/api/furniture/item/${id}`, { auth: 'none', signal });
      return { listing: data.listing, related: { fromSeller: data.related?.fromSeller ?? [], similar: data.related?.similar ?? [] } };
    },
  });

/** Sends an inquiry about a piece — signed in, or as a guest with name + phone in the body. */
export const useSendFurnitureInquiry = () => {
  const signedIn = useIsSignedIn('buyer');
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: FurnitureInquiryBody) => api.post<FurnitureInquiryCreated>('/api/furniture/inquiries', { auth: signedIn ? 'buyer' : 'none', body }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: furnitureKeys.inquiries() }),
  });
};

/** A furniture inquiry thread of the signed-in buyer; polls while `live` (the screen is focused). */
export const useFurnitureInquiry = (id: string | null, live: boolean) => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: furnitureKeys.inquiry(id ?? ''),
    enabled: signedIn && !!id,
    refetchInterval: live ? THREAD_POLL_MS : false,
    queryFn: async ({ signal }) => (await api.get<{ inquiry: FurnitureInquiry }>(`/api/furniture/inquiries/${id}`, { auth: 'buyer', signal })).inquiry,
  });
};

export const useSendFurnitureMessage = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.post(`/api/furniture/inquiries/${id}/messages`, { auth: 'buyer', body: { body } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: furnitureKeys.inquiry(id) });
      void queryClient.invalidateQueries({ queryKey: furnitureKeys.inquiries() });
    },
  });
};
