import { useQuery } from '@tanstack/react-query';

import { api } from '@/api';
import { privateKey } from '@/session';

/** `GET /api/stats/mine?vertical=` — all-time and last-30-days counts per item id (services: keyed by the provider id). */
export type StatsVertical = 'stone' | 'machinery' | 'blocks' | 'furniture' | 'services' | 'supplies';

interface Pair {
  all: number;
  d30: number;
}
export interface ListingStatsEntry {
  views: Pair;
  clicks: Pair;
  shares: Pair;
  inquiries: Pair;
}
export type ListingStatsMap = Record<string, ListingStatsEntry>;

export const statsKey = (vertical: StatsVertical) => privateKey('seller', 'stats', vertical);

/** Views · inquiries of the seller's own items in one section (the seller sees these two; clicks / shares are in Reports). */
export const useListingStats = (vertical: StatsVertical, enabled = true) =>
  useQuery({
    queryKey: statsKey(vertical),
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<ListingStatsMap> => (await api.get<{ stats?: ListingStatsMap }>('/api/stats/mine', { query: { vertical }, auth: 'seller' })).stats ?? {},
  });

/** `ItemCard`'s `stats` prop for one item (all-time numbers); null while there is nothing to show. */
export const cardStats = (map: ListingStatsMap | undefined, id: string): { views: number; inquiries: number } | null => {
  const entry = map?.[id];
  return entry ? { views: entry.views?.all ?? 0, inquiries: entry.inquiries?.all ?? 0 } : null;
};
