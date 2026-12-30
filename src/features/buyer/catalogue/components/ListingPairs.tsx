import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, type ReactElement } from 'react';
import { RefreshControl, View } from 'react-native';

import { ListingCard } from '@/features/listings/components/ListingCard';
import type { PublicListing } from '@/features/listings/types';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles, useTheme } from '@/theme';
import { Text } from '@/ui';

export interface ListingBlock {
  key: string;
  /** Grade heading ("Ziarat White Marble — Plain"); none for an ungraded stone. */
  title?: string;
  caption?: string;
  listings: readonly PublicListing[];
}

type Row = { kind: 'title'; key: string; title: string; caption?: string } | { kind: 'pair'; key: string; left: PublicListing; right: PublicListing | null };

/** Blocks → virtualised rows: a heading row per labelled block, then its listings two by two. */
export const rowsOf = (blocks: readonly ListingBlock[]): Row[] => {
  const rows: Row[] = [];
  for (const block of blocks) {
    if (!block.listings.length) continue;
    if (block.title) rows.push({ kind: 'title', key: `t-${block.key}`, title: block.title, caption: block.caption });
    for (let i = 0; i < block.listings.length; i += 2) {
      const left = block.listings[i] as PublicListing;
      rows.push({ kind: 'pair', key: `${block.key}-${left.id}`, left, right: block.listings[i + 1] ?? null });
    }
  }
  return rows;
};

export interface ListingPairsProps {
  blocks: readonly ListingBlock[];
  /** Scrolls above the listings (name, price, tables). */
  header?: ReactElement | null;
  /** Scrolls below them (related stones, FAQ). */
  footer?: ReactElement | null;
  refreshing: boolean;
  onRefresh: () => void;
}

/**
 * A stone's listings, grouped by grade, as a virtualised two-column list with
 * the rest of the screen in its header and footer. Not paged — the hub API
 * sends up to 48 listings per section in one answer.
 */
export function ListingPairs({ blocks, header, footer, refreshing, onRefresh }: ListingPairsProps) {
  const t = useTheme();
  const s = useStyles();
  const router = useRouter();
  const rows = useMemo(() => rowsOf(blocks), [blocks]);
  const open = useCallback((listing: PublicListing) => router.push(href(appRoutes.listing(listing))), [router]);

  return (
    <FlashList
      data={rows}
      keyExtractor={(row) => row.key}
      getItemType={(row) => row.kind}
      renderItem={({ item }) =>
        item.kind === 'title' ? (
          <View style={s.title}>
            <Text variant="heading">{item.title}</Text>
            {item.caption ? <Text variant="caption">{item.caption}</Text> : null}
          </View>
        ) : (
          <View style={s.pair}>
            <View style={s.cell}>
              <ListingCard listing={item.left} onPress={open} />
            </View>
            <View style={s.cell}>{item.right ? <ListingCard listing={item.right} onPress={open} /> : null}</View>
          </View>
        )
      }
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.brand} colors={[t.colors.brand]} progressBackgroundColor={t.colors.surface} />}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={s.content}
    />
  );
}

const GAP = 12;

const useStyles = makeStyles((t) => ({
  content: { paddingBottom: t.spacing.xxxl },
  title: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.md, paddingBottom: t.spacing.md, gap: 2 },
  pair: { flexDirection: 'row', gap: GAP, paddingHorizontal: t.layout.screenPadding, paddingBottom: GAP },
  cell: { flex: 1 },
}));
