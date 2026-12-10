import { useQuery } from '@tanstack/react-query';

import { api } from '@/api';
import type { CatalogFlags, CatalogTreeNode } from '@shared/catalog-schema';

import { localCatalogTree, stoneCategoryChips, type CategoryChip } from './chips';

export const catalogKeys = { tree: ['catalog'] as const };

interface CatalogResponse {
  flags?: Partial<CatalogFlags>;
  tree?: CatalogTreeNode[];
}

/**
 * The category catalogue with live counts (`GET /api/catalog`, cached 10 min
 * like the web). Falls back to the bundled catalogue (same tree, no counts)
 * while loading or offline, so category UI never waits on the network.
 */
export const useCatalog = (): { tree: CatalogTreeNode[]; isLive: boolean } => {
  const query = useQuery({
    queryKey: catalogKeys.tree,
    staleTime: 10 * 60_000,
    queryFn: async () => (await api.get<CatalogResponse>('/api/catalog', { auth: 'none' })).tree ?? [],
  });
  const live = !!query.data?.length;
  return { tree: live ? (query.data as CatalogTreeNode[]) : localCatalogTree(), isLive: live };
};

/** Stone category chips for the home screen. */
export const useStoneCategoryChips = (): CategoryChip[] => stoneCategoryChips(useCatalog().tree);
