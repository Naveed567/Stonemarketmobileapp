/**
 * Seller report — `GET /api/reports/mine` (verified sellers). Every filter is
 * in the query string, built by the shared filter model (`filtersToQuery`,
 * defaults omitted), so the API reads exactly what the web console sends.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { api } from '@/api';
import { privateKey } from '@/session';
import { filtersToQuery, type ReportFilters } from '@shared/reports';

import type { MineReport } from './types';

export const reportKeys = {
  all: privateKey('seller', 'reports'),
  mine: (query: string) => privateKey('seller', 'reports', 'mine', query),
};

/** The report for these filters. The previous answer stays on screen while a new period loads. */
export const useMyReport = (filters: ReportFilters, enabled = true) => {
  const query = filtersToQuery(filters);
  return useQuery({
    queryKey: reportKeys.mine(query),
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => api.get<MineReport>(`/api/reports/mine${query ? `?${query}` : ''}`, { auth: 'seller', signal }),
  });
};
