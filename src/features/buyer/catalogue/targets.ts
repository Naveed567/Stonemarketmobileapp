/**
 * Where a catalogue node lives in the app — the app's port of the buyer site's
 * `catalogHref` (apps/user-ui/src/utils/catalog.ts). Pure; tested in targets.test.ts.
 *
 * The site 308s `/categories/<slug>` to a node's canonical page. The app keeps
 * the same "one screen per thing" rule without the SEO redirects:
 *   stone      every node (groups, materials, product types)  → the category screen
 *   furniture  top → /furniture · one category → /furniture/<category-slug> · several → category screen
 *   blocks     top → /blocks · stone-type nodes → category screen (blocks feed, ?stoneType=)
 *   machinery  top → /machinery · one category, no condition → /machinery/<category> · types / used → category screen
 *   services   top → /services · a type → /services/<type> · one sub → /services/<type>/<sub> · several → category screen
 *   supplies   every node → /supplies/<slug>
 */
import { CATALOG, nodeBySlug, type CatalogNode, type CatalogTreeNode, type CatalogVertical } from '@shared/catalog-schema';
import { SERVICE_TYPE_SLUGS, subcategorySlug, type ServiceType } from '@shared/fixers-schema';
import { FURNITURE_CATEGORY_SLUGS } from '@shared/furniture-schema';

import { appRoutes } from '@/navigation/route-map';

/** Parents whose children are stone MATERIALS (the site serves them at /<slug>). */
export const MATERIAL_PARENTS: readonly string[] = ['natural_stone', 'engineered_stone'];

export const isMaterialNode = (node: Pick<CatalogNode, 'vertical' | 'parent'>): boolean =>
  node.vertical === 'stone' && !!node.parent && MATERIAL_PARENTS.includes(node.parent);

const CATALOG_MATERIALS: readonly CatalogNode[] = CATALOG.filter(isMaterialNode);

export interface CategoryTarget {
  /** `category` = the app's category screen owns the node; `section` = the section's own screen does. */
  kind: 'category' | 'section';
  path: string;
}

const own = (node: Pick<CatalogNode, 'slug'>): CategoryTarget => ({ kind: 'category', path: appRoutes.category(node.slug) });
const section = (path: string): CategoryTarget => ({ kind: 'section', path });

/** Where a node's tile leads in the app. */
export const categoryTarget = (node: CatalogNode): CategoryTarget => {
  switch (node.vertical) {
    case 'stone':
      return own(node);
    case 'furniture': {
      if (!node.parent) return section(appRoutes.furniture());
      const cats = node.match.categories ?? [];
      return cats.length === 1 ? section(appRoutes.furniture(FURNITURE_CATEGORY_SLUGS[cats[0]!])) : own(node);
    }
    case 'blocks':
      return node.parent ? own(node) : section(appRoutes.blocks());
    case 'machinery': {
      if (!node.parent) return section(appRoutes.machinery());
      const cats = node.match.categories ?? [];
      return cats.length === 1 && !node.match.condition ? section(appRoutes.machinery(cats[0])) : own(node);
    }
    case 'services': {
      if (!node.parent) return section(appRoutes.services());
      const { serviceType, subs } = node.match;
      if (!serviceType) return own(node);
      const type = SERVICE_TYPE_SLUGS[serviceType as ServiceType] ?? serviceType;
      if (!subs) return section(appRoutes.services(type));
      return subs.length === 1 ? section(appRoutes.services(type, subcategorySlug(serviceType, subs[0]!))) : own(node);
    }
    case 'supplies':
      return section(appRoutes.supplies(node.slug));
  }
};

/** True when the category screen is this node's own screen. */
export const ownsCategoryScreen = (node: CatalogNode): boolean => categoryTarget(node).kind === 'category';

/* ───────────── copy (same words as the site) ───────────── */

const NOUNS: Record<CatalogVertical, string> = { stone: 'listing', furniture: 'piece', blocks: 'lot', machinery: 'machine', services: 'provider', supplies: 'listing' };

/** 1500 → "1,500" without Intl (Hermes builds differ). */
const group = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "1,204 listings" · "1 machine" · "3 providers". */
export const itemNoun = (vertical: CatalogVertical, n: number): string => `${group(n)} ${NOUNS[vertical]}${n === 1 ? '' : 's'}`;

/** Tile caption: the live count, or the muted "No listings yet". */
export const tileCaption = (vertical: CatalogVertical, count: number | undefined): string | null =>
  count === undefined ? null : count < 1 ? 'No listings yet' : itemNoun(vertical, count);

/* ───────────── the live tree (GET /api/catalog) ───────────── */

/** Depth-first search of the live tree by slug. */
export const findTreeNode = (tree: readonly CatalogTreeNode[], slug: string): CatalogTreeNode | null => {
  for (const node of tree) {
    if (node.slug === slug) return node;
    const hit = findTreeNode(node.children, slug);
    if (hit) return hit;
  }
  return null;
};

export type SectionVisibility = Record<CatalogVertical, boolean>;

/**
 * The hub's groups: every AVAILABLE top group (a switched-off section's groups
 * are hidden) that also passes the chrome rule (`visible` = flag on AND ≥ 1
 * live item; stone always), each with its available children — zero-count
 * children included (they render muted).
 */
export const hubGroups = (tree: readonly CatalogTreeNode[], visible: SectionVisibility): { group: CatalogTreeNode; children: CatalogTreeNode[] }[] =>
  tree
    .filter((g) => g.available && (g.vertical === 'stone' || visible[g.vertical]))
    .map((g) => ({ group: g, children: g.children.filter((c) => c.available) }));

/* ───────────── feeds (the site's utils/category-feed.ts) ───────────── */

export interface CategoryFeedRequest {
  path: string;
  params: Record<string, string>;
  /** Key of the row list in the response. */
  listKey: 'listings' | 'providers';
}

/**
 * Which feed a node's grid reads. Every feed takes `?node=<slug>` except
 * blocks, whose nodes are one stone type each. Supplies nodes never get here
 * (they live on /supplies/<slug>) — null.
 */
export const categoryFeedRequest = (vertical: CatalogVertical, slug: string, page = 1, limit = 24): CategoryFeedRequest | null => {
  const params: Record<string, string> = { page: String(page), limit: String(limit) };
  switch (vertical) {
    case 'stone':
      return { path: '/api/listings/search', params: { ...params, node: slug }, listKey: 'listings' };
    case 'machinery':
      return { path: '/api/machinery/feed', params: { ...params, node: slug }, listKey: 'listings' };
    case 'furniture':
      return { path: '/api/furniture/feed', params: { ...params, node: slug }, listKey: 'listings' };
    case 'services':
      return { path: '/api/fixers/feed', params: { ...params, node: slug }, listKey: 'providers' };
    case 'blocks': {
      const node = nodeBySlug(slug);
      const types = node && node.vertical === 'blocks' ? (node.match.stoneTypes ?? []) : [];
      return { path: '/api/blocks/feed', params: types.length === 1 ? { ...params, stoneType: types[0]! } : params, listKey: 'listings' };
    }
    case 'supplies':
      return null;
  }
};

/** "Hi StoneMarket, I'm looking for pavers. Can you help?" — the empty state's WhatsApp text (the site's wording). */
export const askText = (label: string): string => `Hi StoneMarket, I'm looking for ${label.toLowerCase()}. Can you help?`;

/* ───────────── small lookups ───────────── */

/** Stone category key ("sintered_stone") → the slug of its material node ("sintered-stone"; "porcelain" and "ceramic" share one); null for "other". */
export const materialSlugOf = (category: string | null | undefined): string | null => {
  if (!category) return null;
  const hit = CATALOG_MATERIALS.find((n) => n.vertical === 'stone' && ((n.match.categories ?? []) as readonly string[]).includes(category));
  return hit?.slug ?? null;
};

/** A material node's one stone category key; null for any other node. */
export const materialCategoryOf = (node: CatalogNode): string | null =>
  isMaterialNode(node) && node.vertical === 'stone' && node.match.categories?.length === 1 ? (node.match.categories[0] as string) : null;

const SECTION_ROOTS: Record<Exclude<CatalogVertical, 'stone'>, string> = {
  machinery: '/machinery',
  blocks: '/blocks',
  furniture: '/furniture',
  services: '/services',
  supplies: '/supplies',
};

/**
 * The app route of a feed row: its public `path` from the API (the site's URL
 * = the app's route) when it really is a page of that section, else the
 * section's landing — a malformed path never navigates anywhere odd.
 */
export const itemRoute = (vertical: Exclude<CatalogVertical, 'stone'>, path: string | null | undefined): string => {
  const root = SECTION_ROOTS[vertical];
  return typeof path === 'string' && new RegExp(`^${root}/[A-Za-z0-9_-]+$`).test(path) ? path : root;
};
