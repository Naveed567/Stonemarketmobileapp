import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { memo, useCallback, useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { FeedList } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Icon, PriceText, Skeleton, Text } from '@/ui';

import { useBlocksSearch, useMachinerySearch, useSuppliesSearch } from '../api';
import { headingFor, verticalQuery, type Scope } from '../search-model';
import { blockRow, machineryRow, supplyRow } from '../section-rows';
import type { SectionRow } from '../types';

type SectionScope = Exclude<Scope, 'stone'>;

const COPY: Record<SectionScope, { note: string; emptyTitle: string; emptyMessage: string; browse: string; browsePath: string }> = {
  machinery: {
    note: 'Machines only — stone results are on the Stone tab.',
    emptyTitle: 'No machines matched your search',
    emptyMessage: 'Try a make or model (e.g. “Breton”, “bridge saw”), or browse all machinery.',
    browse: 'Browse machinery',
    browsePath: appRoutes.machinery(),
  },
  blocks: {
    note: 'Blocks only — stone results are on the Stone tab.',
    emptyTitle: 'No block lots matched your search',
    emptyMessage: 'Try a stone name or quarry (e.g. “Afyon”, “Carrara”), or browse all blocks.',
    browse: 'Browse blocks',
    browsePath: appRoutes.blocks(),
  },
  supplies: {
    note: 'Tools, chemicals & accessories only — stone results are on the Stone tab.',
    emptyTitle: 'No supplies matched your search',
    emptyMessage: 'Try a product or brand (e.g. “diamond blade”, “epoxy”), or browse all supplies.',
    browse: 'Browse supplies',
    browsePath: appRoutes.supplies(),
  },
};

const SectionResultRow = memo(function SectionResultRow({ row, onPress }: { row: SectionRow; onPress: (row: SectionRow) => void }) {
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[row.title, row.price, row.facts, row.place].filter(Boolean).join(', ')}
      onPress={() => onPress(row)}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
    >
      <View style={s.thumb}>
        {row.coverUrl ? (
          <Image source={{ uri: row.coverUrl }} style={s.image} contentFit="cover" transition={150} recyclingKey={row.id} accessibilityIgnoresInvertColors />
        ) : (
          <Icon name="image-outline" size={24} color="subtle" />
        )}
      </View>
      <View style={s.body}>
        <Text variant="label" numberOfLines={2} style={s.title}>
          {row.title}
        </Text>
        <PriceText size="sm" onRequest={row.priceOnRequest}>
          {row.price}
        </PriceText>
        {row.facts ? (
          <Text variant="caption" numberOfLines={1}>
            {row.facts}
          </Text>
        ) : null}
        {row.place ? (
          <View style={s.place}>
            <Icon name="location-outline" size={13} color="muted" />
            <Text variant="caption" numberOfLines={1} style={s.placeText}>
              {row.place}
            </Text>
          </View>
        ) : null}
      </View>
      <Icon name="chevron-forward" size={18} color="subtle" />
    </Pressable>
  );
});

const idOf = (row: SectionRow): string => row.id;
const ROW_SKELETON = <Skeleton height={104} radius={16} />;

/**
 * Keyword results inside Machinery, Blocks or Supplies — the same feeds the
 * web's `?scope=` tabs read. Rows are light on purpose; the item opens in its
 * own section's detail screen.
 */
export function SectionResults({ scope, q, city }: { scope: SectionScope; q: string; city: string }) {
  const s = useStyles();
  const router = useRouter();
  const query = verticalQuery(scope, { q }, city);
  const machinery = useMachinerySearch(query, scope === 'machinery');
  const blocks = useBlocksSearch(query, scope === 'blocks');
  const supplies = useSuppliesSearch(query, scope === 'supplies');
  const feed = scope === 'machinery' ? machinery : scope === 'blocks' ? blocks : supplies;

  const rows = useMemo<SectionRow[]>(() => {
    const seen = new Set<string>();
    const unique = <T extends { id: string }>(items: T[]): T[] => items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
    if (scope === 'machinery') return unique((machinery.data?.pages ?? []).flatMap((p) => p.listings ?? [])).map((m) => machineryRow(m, (slug) => appRoutes.machinery(slug)));
    if (scope === 'blocks') return unique((blocks.data?.pages ?? []).flatMap((p) => p.listings ?? [])).map((b) => blockRow(b, (slug) => appRoutes.blocks(slug)));
    return unique((supplies.data?.pages ?? []).flatMap((p) => p.listings ?? [])).map((item) => supplyRow(item, (slug) => appRoutes.supplies(slug)));
  }, [scope, machinery.data, blocks.data, supplies.data]);

  const total = (scope === 'machinery' ? machinery.data?.pages[0]?.total : scope === 'blocks' ? blocks.data?.pages[0]?.total : supplies.data?.pages[0]?.total) ?? 0;
  const open = useCallback((row: SectionRow) => router.push(href(row.route)), [router]);
  const renderItem = useCallback((row: SectionRow) => <SectionResultRow row={row} onPress={open} />, [open]);
  const copy = COPY[scope];

  return (
    <FeedList
      feed={feed}
      items={rows}
      keyOf={idOf}
      renderItem={renderItem}
      skeleton={ROW_SKELETON}
      header={
        <View style={s.head}>
          <Text variant="caption">{copy.note}</Text>
          {rows.length > 0 ? (
            <Text variant="label" color="muted" accessibilityLiveRegion="polite">
              {headingFor({ scope, q, city: scope === 'blocks' ? '' : city, total })}
            </Text>
          ) : null}
        </View>
      }
      emptyTitle={copy.emptyTitle}
      emptyMessage={copy.emptyMessage}
      emptyActionLabel={copy.browse}
      onEmptyAction={() => router.push(href(copy.browsePath))}
    />
  );
}

const useStyles = makeStyles((t) => ({
  head: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.xs, paddingBottom: t.spacing.md, gap: t.spacing.xs },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.sm + 2,
    borderRadius: t.radii.md + 2,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  pressed: { opacity: 0.88 },
  thumb: { width: 84, height: 84, borderRadius: t.radii.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  image: { width: '100%', height: '100%' },
  body: { flex: 1, gap: 2 },
  title: { fontSize: 14, lineHeight: 19 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  placeText: { flex: 1 },
}));
