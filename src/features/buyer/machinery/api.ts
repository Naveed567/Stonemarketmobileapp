import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api';
import { usePagedFeed } from '@/features/buyer/kit';
import { privateKey, useIsSignedIn } from '@/session';

import { machineryFeedQuery, type MachineryFilters, type MachineryScope } from './filters';
import type { MachineryInquiryBody, MachineryWantedBody } from './inquiry';
import type { MachineryDetail, MachineryFeed, MachineryLeadCreated, MachinerySitemap, MyMachineryInquiry } from './types';

export const MACHINERY_PAGE_SIZE = 12;

export const machineryKeys = {
  all: ['machinery'] as const,
  feed: (query: Record<string, string | number>) => ['machinery', 'feed', query] as const,
  sitemap: ['machinery', 'sitemap'] as const,
  detail: (id: string) => ['machinery', 'detail', id] as const,
  /** Starts with the buyer's inquiries prefix, so the inquiries list's invalidation reaches it. */
  myInquiries: privateKey('buyer', 'inquiries', 'machinery', 'list'),
};

/** `GET /api/machinery/feed` — live machines, a page at a time. */
export const useMachineryFeed = (filters: MachineryFilters, scope: MachineryScope = {}, options: { enabled?: boolean } = {}) => {
  const query = machineryFeedQuery(filters, scope);
  return usePagedFeed(
    machineryKeys.feed(query),
    (page, signal) => api.get<MachineryFeed>('/api/machinery/feed', { auth: 'none', signal, query: { ...query, page, limit: MACHINERY_PAGE_SIZE } }),
    options,
  );
};

/** Category counts and the category × city pairs that have stock (`GET /api/machinery/sitemap`). */
export const useMachinerySitemap = () =>
  useQuery({
    queryKey: machineryKeys.sitemap,
    staleTime: 10 * 60_000,
    queryFn: ({ signal }) => api.get<MachinerySitemap>('/api/machinery/sitemap', { auth: 'none', signal }),
  });

/** One machine + related rows (`GET /api/machinery/item/:id`). */
export const useMachinery = (id: string | null) =>
  useQuery({
    queryKey: machineryKeys.detail(id ?? ''),
    enabled: !!id,
    queryFn: async ({ signal }): Promise<MachineryDetail> => {
      const data = await api.get<{ listing: MachineryDetail['listing']; related?: Partial<MachineryDetail['related']> }>(`/api/machinery/item/${id}`, { auth: 'none', signal });
      return { listing: data.listing, related: { fromSeller: data.related?.fromSeller ?? [], similar: data.related?.similar ?? [] } };
    },
  });

/** `POST /api/machinery/item/:id/inquiry` — sent with the buyer's session when there is one (the API then files it under the account). */
export const useSendMachineryInquiry = () => {
  const signedIn = useIsSignedIn('buyer');
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: MachineryInquiryBody }) => api.post<MachineryLeadCreated>(`/api/machinery/item/${id}/inquiry`, { auth: signedIn ? 'buyer' : 'none', body }),
    onSuccess: () => {
      if (signedIn) void queryClient.invalidateQueries({ queryKey: privateKey('buyer', 'inquiries') });
    },
  });
};

/** `POST /api/machinery/wanted` — a request with no listing attached. */
export const useSendMachineryWanted = () => {
  const signedIn = useIsSignedIn('buyer');
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: MachineryWantedBody) => api.post<MachineryLeadCreated>('/api/machinery/wanted', { auth: signedIn ? 'buyer' : 'none', body }),
    onSuccess: () => {
      if (signedIn) void queryClient.invalidateQueries({ queryKey: privateKey('buyer', 'inquiries') });
    },
  });
};

/** The signed-in buyer's machinery leads (`GET /api/machinery/my-inquiries`; up to 100, newest first). There is no per-lead route. */
export const useMyMachineryInquiries = () => {
  const signedIn = useIsSignedIn('buyer');
  return useQuery({
    queryKey: machineryKeys.myInquiries,
    enabled: signedIn,
    queryFn: async ({ signal }) => (await api.get<{ inquiries?: MyMachineryInquiry[] }>('/api/machinery/my-inquiries', { auth: 'buyer', signal })).inquiries ?? [],
  });
};
