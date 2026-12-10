import { catalogTree, type CatalogTreeNode } from '@shared/catalog-schema';

export interface CategoryChip {
  key: string;
  slug: string;
  label: string;
  /** Live listings under the node; undefined when the API gave no counts. */
  count?: number;
}

/** The bare catalogue (stone groups only, no counts) — used until `GET /api/catalog` answers, and if it fails. */
export const localCatalogTree = (): CatalogTreeNode[] => catalogTree();

/**
 * Home-screen category chips: the stone MATERIAL nodes (children of Natural /
 * Engineered stone — Marble, Granite, Onyx …). With live counts, only nodes
 * that have at least one listing are shown, most stocked first; without
 * counts, catalogue order.
 */
export const stoneCategoryChips = (tree: readonly CatalogTreeNode[], max = 12): CategoryChip[] => {
  const materials = tree
    .filter((group) => group.vertical === 'stone' && (group.key === 'natural_stone' || group.key === 'engineered_stone'))
    .flatMap((group) => group.children);
  const counted = materials.some((n) => typeof n.count === 'number');
  const shown = counted ? materials.filter((n) => (n.count ?? 0) >= 1).sort((a, b) => (b.count ?? 0) - (a.count ?? 0)) : materials;
  return shown.slice(0, max).map((n) => ({ key: n.key, slug: n.slug, label: n.shortLabel ?? n.label, count: n.count }));
};
