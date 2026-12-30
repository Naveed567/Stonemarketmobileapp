import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { useVisibleVerticals } from '@/config/hooks';
import { Section, StackHeader } from '@/features/buyer/kit';
import { useCatalog } from '@/features/catalog/api';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Card, Chip, Divider, EmptyState, ListItem, Screen, Text, usePullToRefresh } from '@/ui';

import { useRefreshCatalog } from '../api';
import { PageIntro } from '../components/bits';
import { CategoryTiles } from '../components/CategoryTiles';
import { categoryTarget, hubGroups, itemNoun } from '../targets';

/**
 * /categories — the category browser: every catalogue group that is open
 * (chrome rule: flag on AND ≥ 1 live item; stone always) with its categories
 * and live counts. Categories with nothing live read muted.
 */
export function CategoriesScreen() {
  const s = useStyles();
  const router = useRouter();
  const { tree } = useCatalog();
  const visible = useVisibleVerticals();
  const refresh = usePullToRefresh(useRefreshCatalog());
  const [only, setOnly] = useState<string | null>(null);

  const groups = hubGroups(tree, visible);
  const picked = groups.some((g) => g.group.key === only) ? only : null;
  const shown = picked ? groups.filter((g) => g.group.key === picked) : groups;

  return (
    <Screen header={<StackHeader title="All categories" />} refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />} contentStyle={s.content}>
      <PageIntro title="All categories">
        Everything listed on StoneMarket, by what it is. Every listing comes from a verified seller and is filmed on video — ask us for a quote and our team handles the deal.
      </PageIntro>

      {groups.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips} accessibilityRole="tablist" accessibilityLabel="Category groups">
          <Chip label="All" selected={!picked} onPress={() => setOnly(null)} />
          {groups.map(({ group }) => (
            <Chip key={group.key} label={group.shortLabel ?? group.label} selected={group.key === picked} onPress={() => setOnly(group.key === picked ? null : group.key)} />
          ))}
        </ScrollView>
      ) : null}

      {shown.length === 0 ? <EmptyState icon="grid-outline" title="No categories to show" message="Pull down to try again." /> : null}

      {shown.map(({ group, children }) => (
        <Section
          key={group.key}
          title={group.label}
          actionLabel={group.count && group.count > 0 ? `See all ${itemNoun(group.vertical, group.count)}` : 'Open'}
          onAction={() => router.push(href(categoryTarget(group).path))}
        >
          <Text color="muted" style={s.description}>
            {group.description}
          </Text>
          <CategoryTiles nodes={children} />
        </Section>
      ))}

      <Section title="Prices and help">
        <Card padded={false}>
          <ListItem icon="pricetags-outline" title="Rate list" subtitle="Marble and granite prices this month" onPress={() => router.push(href(appRoutes.rateList))} />
          <Divider />
          <ListItem icon="calculator-outline" title="Cost calculator" subtitle="Rooms, marla or a measurement sheet" onPress={() => router.push(href(appRoutes.calculator))} />
          <Divider />
          <ListItem icon="help-circle-outline" title="FAQs" subtitle="Prices, ordering, delivery and care" onPress={() => router.push(href(appRoutes.faq))} />
        </Card>
      </Section>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xxl, paddingTop: t.spacing.sm },
  bleed: { marginHorizontal: -t.layout.screenPadding, flexGrow: 0 },
  chips: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.sm },
  description: { marginTop: -t.spacing.sm },
}));
