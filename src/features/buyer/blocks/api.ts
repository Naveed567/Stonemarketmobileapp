import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import type { BlockLead } from '@/features/buyer/inquiries/types';
import { usePagedFeed } from '@/features/buyer/kit';
import { privateKey, useIsSignedIn } from '@/session';

import { blockFeedQuery, type BlockFilters, type BlockQuoteBody } from './model';
import type { BlockDetail, BlockFeed, BlockLeadCreated, BlockSitemap } from './types';

export const BLOCKS_PAGE_SIZE = 12;

export const blockKeys = {
  all: ['blocks'] as const,
  feed: (query: Record<string, string>) => ['blocks', 'feed', query] as const,
  sitemap: ['blocks', 'sitemap'] as const,
  detail: (id: string) => ['blocks', 'detail', id] as const,
  /** Starts with the buyer's inquiries prefix, so the inquiries list's invalidation reaches it. */
  myInquiries: privateKey('buyer', 'inquiries', 'blocks', 'list'),
};

/** `GET /api/blocks/feed` — live lots, newest first (the feed has no sort), a page at a time. */
export const useBlocksFeed = (filters: BlockFilters) => {
  const query = blockFeedQuery(filters);
  return usePagedFeed(blockKeys.feed(query), (page, signal) => api.get<BlockFeed>('/api/blocks/feed', { auth: 'none', signal, query: { ...query, page, limit: BLOCKS_PAGE_SIZE } }));
};

/** The facets behind the filters: origin groups, countries abroad, cities (`GET /api/blocks/sitemap`). */
export const useBlocksSitemap = () =>
  useQuery({
    queryKey: blockKeys.sitemap,
    staleTime: 10 * 60_000,
    queryFn: ({ signal }) => api.get<BlockSitemap>('/api/blocks/sitemap', { auth: 'none', signal }),
  });

/** One lot + related rows (`GET /api/blocks/item/:id`). */
export const useBlock = (id: string | null) =>
  useQuery({
    queryKey: blockKeys.detail(id ?? ''),
    enabled: !!id,
    queryFn: async ({ signal }): Promise<BlockDetail> => {
      const data = await api.get<{ listing: BlockDetail['listing']; related?: Partial<BlockDetail['related']>; domesticListings?: number }>(`/api/blocks/item/${id}`, { auth: 'none', signal });
      return {
        listing: data.listing,
        related: { fromSeller: data.related?.fromSeller ?? [], similar: data.related?.similar ?? [] },
        domesticListings: Number(data.domesticListings ?? 0) || 0,
      };
    },
  });

/**
 * `POST /api/blocks/item/:id/inquiry` — the RFQ. Sent with the buyer's session
 * when there is one (the API then files it under the account); a guest's
 * request is not linked to any account.
 */
export const useSendBlockQuote = () => {
  const signedIn = useIsSignedIn('buyer');
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: BlockQuoteBody }) => api.post<BlockLeadCreated>(`/api/blocks/item/${id}/inquiry`, { auth: signedIn ? 'buyer' : 'none', body }),
    onSuccess: () => {
      if (signedIn) void queryClient.invalidateQueries({ queryKey: privateKey('buyer', 'inquiries') });
    },
  });
};

/** The signed-in buyer's block quote requests (`GET /api/blocks/my-inquiries`; up to 100, newest first). There is no per-request route. */
export const useMyBlockInquiries = () => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: blockKeys.myInquiries,
    enabled: signedIn,
    queryFn: async ({ signal }) => (await api.get<{ inquiries?: BlockLead[] }>('/api/blocks/my-inquiries', { auth: 'buyer', signal })).inquiries ?? [],
  });
};
