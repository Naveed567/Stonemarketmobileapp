import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, type ReactElement } from 'react';
import { ActivityIndicator, RefreshControl, View } from 'react-native';

import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles, useTheme } from '@/theme';
import { EmptyState, ErrorState, Text, usePullToRefresh } from '@/ui';

import { useListingFeed } from '../api';
import type { ListingFilters, PublicListing } from '../types';
import { ListingCard, ListingCardSkeleton } from './ListingCard';

export interface ListingGridProps {
  filters: ListingFilters;
  /** Scrolls with the grid (hero, chips, section title). */
  header?: ReactElement | null;
  /** Shown when the search finds nothing. */
  emptyTitle?: string;
  emptyMessage?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  /** Extra refetches to run on pull-to-refresh (catalogue counts, cities …). */
  onRefreshExtra?: () => Promise<unknown>;
  /** Do not fetch yet (search screen before anything is typed). */
  enabled?: boolean;
  /** Shown under the last card once every result is on screen (search: "More in other cities"). */
  footerExtra?: ReactElement | null;
  /** Replaces the default empty state altogether. */
  emptyComponent?: ReactElement | null;
}

const SKELETONS = Array.from({ length: 6 }, (_, i) => i);
const GAP = 12;

/**
 * The live listing feed as a two-column grid: skeletons while loading,
 * infinite scroll, pull to refresh, empty and error states. Used by Home and
 * Search; M2 reuses it for category and stone-hub screens.
 */
export function ListingGrid({ filters, header, emptyTitle, emptyMessage, emptyActionLabel, onEmptyAction, onRefreshExtra, enabled = true, footerExtra, emptyComponent }: ListingGridProps) {
  const t = useTheme();
  const s = useStyles();
  const router = useRouter();
  const feed = useListingFeed(filters, { enabled });
  const { refetch } = feed;
  const refresh = usePullToRefresh(useCallback(() => Promise.all([refetch(), onRefreshExtra?.()]), [refetch, onRefreshExtra]));

  const listings = useMemo(() => {
    // A listing can move between pages while the buyer scrolls — keep the first copy only.
    const seen = new Set<string>();
    return (feed.data?.pages ?? []).flatMap((p) => p.listings).filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true)));
  }, [feed.data]);

  const open = useCallback((listing: PublicListing) => router.push(href(appRoutes.listing(listing))), [router]);

  const footer = feed.isFetchingNextPage ? (
    <ActivityIndicator color={t.colors.brand} style={s.footer} />
  ) : feed.isFetchNextPageError ? (
    <ErrorState error={feed.error} title="Could not load more" onRetry={() => void feed.fetchNextPage()} />
  ) : listings.length > 0 && !feed.hasNextPage ? (
    <View>
      {footerExtra}
      <Text variant="caption" align="center" style={s.footer}>
        You have seen every listing here.
      </Text>
    </View>
  ) : null;

  const empty = !enabled ? null : feed.isPending ? (
    <View style={s.skeletonGrid}>
      {SKELETONS.map((i) => (
        <View key={i} style={s.skeletonCell}>
          <ListingCardSkeleton />
        </View>
      ))}
    </View>
  ) : feed.isError ? (
    <ErrorState error={feed.error} onRetry={() => void feed.refetch()} retrying={feed.isRefetching} />
  ) : emptyComponent ? (
    emptyComponent
  ) : (
    <EmptyState
      icon="search-outline"
      title={emptyTitle ?? 'No listings found'}
      message={emptyMessage ?? 'Try another category or city.'}
      actionLabel={emptyActionLabel}
      onAction={onEmptyAction}
    />
  );

  return (
    <FlashList
      data={listings}
      numColumns={2}
      keyExtractor={(l) => l.id}
      renderItem={({ item, index }) => (
        <View style={[s.cell, index % 2 === 0 ? s.cellLeft : s.cellRight]}>
          <ListingCard listing={item} onPress={open} />
        </View>
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      onEndReached={() => {
        if (feed.hasNextPage && !feed.isFetchingNextPage && !feed.isFetchNextPageError) void feed.fetchNextPage();
      }}
      onEndReachedThreshold={0.6}
      refreshControl={
        <RefreshControl
          refreshing={refresh.refreshing}
          onRefresh={refresh.onRefresh}
          tintColor={t.colors.brand}
          colors={[t.colors.brand]}
          progressBackgroundColor={t.colors.surface}
        />
      }
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={s.content}
    />
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingBottom: t.spacing.xxxl },
  cell: { flex: 1, paddingBottom: GAP },
  cellLeft: { paddingLeft: t.layout.screenPadding, paddingRight: GAP / 2 },
  cellRight: { paddingRight: t.layout.screenPadding, paddingLeft: GAP / 2 },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: t.layout.screenPadding - GAP / 2 },
  skeletonCell: { width: '50%', paddingHorizontal: GAP / 2, paddingBottom: GAP },
  footer: { paddingVertical: t.spacing.xl },
}));
