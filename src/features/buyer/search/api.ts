import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { api } from '@/api';
import { usePagedFeed } from '@/features/buyer/kit';

import { MIN_SUGGEST_LENGTH, type SuggestResponse } from './suggest-rows';
import type { BlockHit, MachineryHit, SectionFeed, SupplyHit } from './types';

const PAGE = 12;
const STALE = 60_000;

/** Keyword search inside a section — the same feed endpoints and parameters the web's `?scope=` uses. */
export const useMachinerySearch = (query: { q?: string; city?: string }, enabled: boolean) =>
  usePagedFeed(['search', 'machinery', query.q ?? '', query.city ?? ''], (page, signal) => api.get<SectionFeed<MachineryHit>>('/api/machinery/feed', { auth: 'none', signal, query: { ...query, page, limit: PAGE } }), {
    enabled,
    staleTime: STALE,
  });

/** Blocks have no city filter in search (as on the web). */
export const useBlocksSearch = (query: { q?: string }, enabled: boolean) =>
  usePagedFeed(['search', 'blocks', query.q ?? ''], (page, signal) => api.get<SectionFeed<BlockHit>>('/api/blocks/feed', { auth: 'none', signal, query: { q: query.q, page, limit: PAGE } }), { enabled, staleTime: STALE });

export const useSuppliesSearch = (query: { q?: string; city?: string }, enabled: boolean) =>
  usePagedFeed(['search', 'supplies', query.q ?? '', query.city ?? ''], (page, signal) => api.get<SectionFeed<SupplyHit>>('/api/supplies/feed', { auth: 'none', signal, query: { ...query, page, limit: PAGE } }), {
    enabled,
    staleTime: STALE,
  });

/**
 * The search box's suggestions (`GET /api/recommend/suggest`): typed (two letters
 * or more) → `items` with a stock line; an empty box → `trending` + `popular`
 * near the buyer's city. Never blocks the box: a failure is just "no suggestions".
 */
export const useSearchSuggest = (typed: string, city: string, enabled: boolean) => {
  const q = typed.trim().length >= MIN_SUGGEST_LENGTH ? typed.trim().slice(0, 80) : '';
  return useQuery({
    queryKey: ['search', 'suggest', q.toLowerCase(), city],
    enabled,
    staleTime: STALE,
    retry: false,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => api.get<SuggestResponse>('/api/recommend/suggest', { auth: 'none', signal, timeoutMs: 8000, query: { q: q || undefined, city: city || undefined } }),
  });
};
