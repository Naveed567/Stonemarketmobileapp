import { CATALOG, catalogTree, nodeByKey, nodeBySlug, type CatalogNode } from '@shared/catalog-schema';

import {
  askText,
  categoryFeedRequest,
  categoryTarget,
  findTreeNode,
  hubGroups,
  isMaterialNode,
  itemNoun,
  itemRoute,
  materialCategoryOf,
  materialSlugOf,
  ownsCategoryScreen,
  tileCaption,
} from './targets';

const node = (slug: string): CatalogNode => {
  const n = nodeBySlug(slug);
  if (!n) throw new Error(`no node ${slug}`);
  return n;
};
const ALL_ON = { stone: true, furniture: true, blocks: true, machinery: true, services: true, supplies: true };

describe('categoryTarget', () => {
  it('keeps every stone node on the category screen (groups, materials, product types)', () => {
    for (const n of CATALOG.filter((x) => x.vertical === 'stone')) expect(categoryTarget(n)).toEqual({ kind: 'category', path: `/categories/${n.slug}` });
    expect(isMaterialNode(node('marble'))).toBe(true);
    expect(isMaterialNode(node('natural-stone'))).toBe(false);
  });

  it('sends section tops to the section screens', () => {
    expect(categoryTarget(nodeByKey('furniture_decor')!).path).toBe('/furniture');
    expect(categoryTarget(nodeByKey('blocks')!).path).toBe('/blocks');
    expect(categoryTarget(nodeByKey('machinery')!).path).toBe('/machinery');
    expect(categoryTarget(nodeByKey('services')!).path).toBe('/services');
  });

  it('sends every supplies node to /supplies/<slug>', () => {
    for (const n of CATALOG.filter((x) => x.vertical === 'supplies')) expect(categoryTarget(n)).toEqual({ kind: 'section', path: `/supplies/${n.slug}` });
  });

  it('single-category furniture / machinery nodes go to the section, the rest stay here', () => {
    for (const n of CATALOG.filter((x) => x.parent && (x.vertical === 'furniture' || x.vertical === 'machinery'))) {
      const t = categoryTarget(n);
      const cats = (n.match as { categories?: readonly string[] }).categories ?? [];
      const condition = n.vertical === 'machinery' ? n.match.condition : undefined;
      if (cats.length === 1 && !condition) {
        expect(t.kind).toBe('section');
        expect(t.path.startsWith(`/${n.vertical}/`)).toBe(true);
        expect(t.path.split('/')).toHaveLength(3);
      } else expect(t).toEqual({ kind: 'category', path: `/categories/${n.slug}` });
    }
  });

  it('services: type → /services/<type>, one sub → /services/<type>/<sub>, several subs → here', () => {
    for (const n of CATALOG.filter((x) => x.parent && x.vertical === 'services')) {
      if (n.vertical !== 'services') continue;
      const t = categoryTarget(n);
      const { serviceType, subs } = n.match;
      if (!serviceType || (subs && subs.length !== 1)) expect(t.kind).toBe('category');
      else {
        expect(t.kind).toBe('section');
        expect(t.path.split('/')).toHaveLength(subs ? 4 : 3);
        expect(t.path).toMatch(/^\/services\/[a-z0-9-]+(\/[a-z0-9-]+)?$/);
      }
    }
  });

  it('block stone-type nodes stay on the category screen', () => {
    const kids = CATALOG.filter((x) => x.vertical === 'blocks' && x.parent);
    expect(kids.length).toBeGreaterThan(0);
    for (const n of kids) expect(ownsCategoryScreen(n)).toBe(true);
  });

  it('every node has exactly one target with an app path', () => {
    for (const n of CATALOG) expect(categoryTarget(n).path).toMatch(/^\/(categories|furniture|machinery|blocks|services|supplies)(\/[a-z0-9_-]+)*$/);
  });
});

describe('categoryFeedRequest', () => {
  it('reads the right feed per section', () => {
    expect(categoryFeedRequest('stone', 'pavers', 2, 12)).toEqual({ path: '/api/listings/search', params: { page: '2', limit: '12', node: 'pavers' }, listKey: 'listings' });
    expect(categoryFeedRequest('machinery', 'x')?.path).toBe('/api/machinery/feed');
    expect(categoryFeedRequest('furniture', 'x')?.path).toBe('/api/furniture/feed');
    expect(categoryFeedRequest('services', 'x')).toMatchObject({ path: '/api/fixers/feed', listKey: 'providers', params: { node: 'x' } });
    expect(categoryFeedRequest('supplies', 'x')).toBeNull();
  });

  it('blocks nodes filter by their one stone type, never by node', () => {
    const kid = CATALOG.find((x) => x.vertical === 'blocks' && x.parent && x.match.stoneTypes?.length === 1)!;
    const req = categoryFeedRequest('blocks', kid.slug)!;
    expect(req.path).toBe('/api/blocks/feed');
    expect(req.params.stoneType).toBe((kid.match as { stoneTypes: string[] }).stoneTypes[0]);
    expect(req.params.node).toBeUndefined();
    expect(categoryFeedRequest('blocks', 'blocks')!.params.stoneType).toBeUndefined();
  });
});

describe('copy + tree helpers', () => {
  it('counts read like the site', () => {
    expect(itemNoun('stone', 1204)).toBe('1,204 listings');
    expect(itemNoun('machinery', 1)).toBe('1 machine');
    expect(itemNoun('services', 3)).toBe('3 providers');
    expect(itemNoun('blocks', 2)).toBe('2 lots');
    expect(itemNoun('furniture', 0)).toBe('0 pieces');
    expect(tileCaption('stone', 0)).toBe('No listings yet');
    expect(tileCaption('stone', undefined)).toBeNull();
    expect(tileCaption('furniture', 4)).toBe('4 pieces');
    expect(askText('Pavers & Cobbles')).toBe("Hi StoneMarket, I'm looking for pavers & cobbles. Can you help?");
  });

  it('finds nodes at any depth and shapes the hub', () => {
    const flags = { machinery: true, blocks: false, furniture: true, services: true, supplies: true };
    const tree = catalogTree(flags, { marble: 5 });
    expect(findTreeNode(tree, 'marble')?.count).toBe(5);
    expect(findTreeNode(tree, 'nope')).toBeNull();
    const groups = hubGroups(tree, { ...ALL_ON, machinery: false });
    const verticals = new Set(groups.map((g) => g.group.vertical));
    expect(verticals.has('stone')).toBe(true);
    expect(verticals.has('blocks')).toBe(false); // flag off → not available
    expect(verticals.has('machinery')).toBe(false); // flag on but nothing live → chrome rule hides it
    expect(verticals.has('furniture')).toBe(true);
    const natural = groups.find((g) => g.group.key === 'natural_stone')!;
    expect(natural.children.some((c) => c.slug === 'granite' && c.count === 0)).toBe(true); // zero-count tiles stay
  });
});

describe('lookups', () => {
  it('maps stone categories to material nodes and back', () => {

    expect(materialSlugOf('marble')).toBe('marble');
    expect(materialSlugOf('sintered_stone')).toBe('sintered-stone');
    expect(materialSlugOf('other')).toBeNull();
    expect(materialSlugOf(null)).toBeNull();
    expect(materialCategoryOf(node('sintered-stone'))).toBe('sintered_stone');
    expect(materialCategoryOf(node('natural-stone'))).toBeNull();
    expect(materialSlugOf('porcelain')).toBe('porcelain-ceramic');
    expect(materialSlugOf('ceramic')).toBe('porcelain-ceramic');
    // A node that covers several categories has no single category of its own.
    expect(materialCategoryOf(node('porcelain-ceramic'))).toBeNull();
    for (const n of CATALOG.filter(isMaterialNode)) for (const c of n.vertical === 'stone' ? (n.match.categories ?? []) : []) expect(materialSlugOf(c)).toBe(n.slug);
  });

  it('only follows item paths that belong to the section', () => {

    expect(itemRoute('furniture', '/furniture/side-table-islamabad-6adbbbff8136f69533b87dd5')).toBe('/furniture/side-table-islamabad-6adbbbff8136f69533b87dd5');
    expect(itemRoute('machinery', '/furniture/x')).toBe('/machinery');
    expect(itemRoute('blocks', 'https://evil.example/blocks/x')).toBe('/blocks');
    expect(itemRoute('services', '/services/a/b')).toBe('/services');
    expect(itemRoute('services', undefined)).toBe('/services');
  });
});
