import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { View } from 'react-native';

import { breadcrumb, nodeBySlug, type CatalogNode, type CatalogTreeNode, type CatalogVertical } from '@shared/catalog-schema';

import { FeedList, Section, StackHeader, VerticalGate, useFeedItems } from '@/features/buyer/kit';
import { useCatalog } from '@/features/catalog/api';
import { ListingGrid } from '@/features/listings/components/ListingGrid';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { EmptyState, Screen, Text } from '@/ui';

import { useLandingCombos, useRateList, useRefreshCatalog, useSectionFeed } from '../api';
import { AskDesk } from '../components/AskDesk';
import { Crumbs, LinkChips, PageIntro, TextLink, type Crumb } from '../components/bits';
import { CategoryTiles } from '../components/CategoryTiles';
import { SectionItemCard } from '../components/SectionItemCard';
import { categoryDisplay, landingSlug } from '../landing';
import { formatRs } from '../prices';
import { materialExtras } from '../rate-list';
import { askText, categoryTarget, findTreeNode, isMaterialNode, itemNoun, itemRoute, materialCategoryOf } from '../targets';
import type { SectionFeedItem, SectionFeedPage } from '../types';

const slugOf = (param: string | string[] | undefined): string =>
  String(Array.isArray(param) ? param[0] : (param ?? ''))
    .trim()
    .toLowerCase();

/** Home › Marble for a material; Home › Categories › group › node for the rest (the site's trails). */
const crumbsOf = (node: CatalogNode): Crumb[] => {
  if (isMaterialNode(node)) return [{ label: 'Home', path: appRoutes.buyerHome }, { label: node.label }];
  const trail = breadcrumb(node.key);
  return [
    { label: 'Home', path: appRoutes.buyerHome },
    { label: 'Categories', path: appRoutes.categories },
    ...trail.map((n, i) => (i === trail.length - 1 ? { label: n.label } : { label: n.shortLabel ?? n.label, path: categoryTarget(n).path })),
  ];
};

const pickItems = (page: SectionFeedPage): readonly SectionFeedItem[] => page.items;
const keyOfItem = (item: SectionFeedItem): string => item.id;

/**
 * /categories/<slug> — one catalogue node: its child categories and its live
 * feed. A node that a section owns (a furniture category, a machinery category,
 * every supplies node …) opens that section's screen instead, as the site's
 * 308 does.
 */
export function CategoryScreen() {
  const params = useLocalSearchParams<{ slug?: string | string[] }>();
  const router = useRouter();
  const node = nodeBySlug(slugOf(params.slug));

  if (!node)
    return (
      <Screen header={<StackHeader title="Category" fallback={appRoutes.categories} />}>
        <EmptyState icon="grid-outline" title="This category does not exist" message="It may have been renamed. Every category is on one screen." actionLabel="All categories" onAction={() => router.replace(href(appRoutes.categories))} />
      </Screen>
    );

  const target = categoryTarget(node);
  if (target.kind === 'section') return <Redirect href={href(target.path)} />;
  if (node.vertical === 'stone') return <StoneCategory node={node} />;
  return (
    <VerticalGate vertical={node.vertical}>
      <SectionCategory node={node} vertical={node.vertical} />
    </VerticalGate>
  );
}

/** What both kinds of node show above their grid. */
function CategoryHead({ node, live, children }: { node: CatalogNode; live: CatalogTreeNode | null; children?: ReactNode }) {
  const s = useStyles();
  const kids = (live?.children ?? []).filter((c) => c.available);
  const count = live?.count;
  return (
    <View style={s.head}>
      <Crumbs crumbs={crumbsOf(node)} />
      <PageIntro title={node.label}>{`${node.description}${count && count > 0 ? ` · ${itemNoun(node.vertical, count)} live now` : ''}`}</PageIntro>
      {kids.length > 0 ? (
        <Section title={`Browse ${node.label.toLowerCase()}`}>
          <CategoryTiles nodes={kids} />
        </Section>
      ) : null}
      {children}
    </View>
  );
}

function StoneCategory({ node }: { node: CatalogNode }) {
  const s = useStyles();
  const router = useRouter();
  const { tree } = useCatalog();
  const refreshCatalog = useRefreshCatalog();
  const material = materialCategoryOf(node);
  const rates = useRateList({ enabled: !!material });
  const combos = useLandingCombos({ enabled: !!material });

  const extras = material ? materialExtras(rates.data, material) : null;
  const cities = material ? (combos.data ?? []).filter((c) => c.category === material).slice(0, 12) : [];
  const label = node.label.toLowerCase();

  const header = (
    <CategoryHead node={node} live={findTreeNode(tree, node.slug)}>
      {extras && extras.colours.length > 0 ? (
        <Section title={`${node.label} by colour`}>
          <LinkChips links={extras.colours.map((c) => ({ key: c.colour, label: c.label, count: c.stones, path: appRoutes.colourHub(node.slug, c.colour) }))} />
        </Section>
      ) : null}
      {extras && extras.popular.length > 0 ? (
        <Section title={`Popular ${label}`}>
          <LinkChips links={extras.popular.map((st) => ({ key: st.slug, label: formatRs(st.range) ? `${st.name} · ${formatRs(st.range)}` : st.name, path: appRoutes.stoneHub(st.slug) }))} />
          <TextLink label={material === 'marble' || material === 'granite' ? `See all ${label} prices in Pakistan` : "See this month's rate list"} onPress={() => router.push(href(appRoutes.rateList))} />
        </Section>
      ) : null}
      {material && cities.length > 0 ? (
        <Section title={`${node.label} by city`}>
          <LinkChips links={cities.map((c) => ({ key: c.city, label: `${categoryDisplay(material)} in ${c.city}`, count: c.count, path: appRoutes.cityLanding(landingSlug(material, c.city)) }))} />
        </Section>
      ) : null}
      <Text variant="heading" style={s.listHead}>
        {node.label} listings
      </Text>
    </CategoryHead>
  );

  return (
    <Screen mode="fixed" header={<StackHeader title={node.label} fallback={appRoutes.categories} />}>
      <ListingGrid
        filters={{ node: node.slug }}
        header={header}
        onRefreshExtra={refreshCatalog}
        emptyComponent={
          <AskDesk
            title={`No ${label} listed right now`}
            message={node.description}
            whatsappText={askText(node.label)}
            actionLabel="All categories"
            onAction={() => router.push(href(appRoutes.categories))}
          />
        }
      />
    </Screen>
  );
}

function SectionCategory({ node, vertical }: { node: CatalogNode; vertical: Exclude<CatalogVertical, 'stone'> }) {
  const s = useStyles();
  const router = useRouter();
  const { tree } = useCatalog();
  const refreshCatalog = useRefreshCatalog();
  const feed = useSectionFeed(vertical, node.slug);
  const items = useFeedItems(feed.data, pickItems, keyOfItem);
  const open = useCallback((item: SectionFeedItem) => router.push(href(itemRoute(vertical, item.path))), [router, vertical]);
  const rows = vertical === 'services';

  return (
    <Screen mode="fixed" header={<StackHeader title={node.shortLabel ?? node.label} fallback={appRoutes.categories} />}>
      <FeedList
        feed={feed}
        items={items}
        keyOf={keyOfItem}
        numColumns={rows ? 1 : 2}
        renderItem={(item) => <SectionItemCard vertical={vertical} item={item} onPress={open} />}
        header={
          <CategoryHead node={node} live={findTreeNode(tree, node.slug)}>
            <Text variant="heading" style={s.listHead}>
              {rows ? 'Providers' : 'Listings'}
            </Text>
          </CategoryHead>
        }
        onRefreshExtra={refreshCatalog}
        emptyComponent={
          <AskDesk
            title={`No ${node.label.toLowerCase()} listed right now`}
            message={node.description}
            whatsappText={askText(node.label)}
            actionLabel="All categories"
            onAction={() => router.push(href(appRoutes.categories))}
          />
        }
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  head: { gap: t.spacing.xl, paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm, paddingBottom: t.spacing.md },
  listHead: { marginTop: t.spacing.xs },
}));
