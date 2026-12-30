import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, type InfiniteData, type QueryKey, type UseInfiniteQueryResult } from '@tanstack/react-query';
import { useCallback, useMemo, type ReactElement } from 'react';
import { ActivityIndicator, RefreshControl, View } from 'react-native';

import { makeStyles, useTheme } from '@/theme';
import { EmptyState, ErrorState, Skeleton, Text, usePullToRefresh, type IconName } from '@/ui';

/** What every public feed of the API answers (page-number paging). */
export interface FeedPage {
  page: number;
  hasMore: boolean;
  total?: number;
}

/**
 * Infinite query over a page-numbered feed:
 *   const feed = usePagedFeed(['machinery', 'feed', filters], (page, signal) => api.get<MachineryFeed>('/api/machinery/feed', { auth: 'none', signal, query: { ...filters, page } }));
 */
export const usePagedFeed = <P extends FeedPage>(queryKey: QueryKey, fetchPage: (page: number, signal: AbortSignal) => Promise<P>, options: { enabled?: boolean; staleTime?: number } = {}) =>
  useInfiniteQuery({
    queryKey,
    enabled: options.enabled ?? true,
    staleTime: options.staleTime,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, signal),
    getNextPageParam: (last: P) => (last.hasMore ? last.page + 1 : undefined),
  });

/** Flattens the pages and drops rows that moved between pages while scrolling. */
export const useFeedItems = <P, T>(data: InfiniteData<P> | undefined, pick: (page: P) => readonly T[], keyOf: (item: T) => string): T[] =>
  useMemo(() => {
    const seen = new Set<string>();
    return (data?.pages ?? []).flatMap((p) => pick(p)).filter((item) => (seen.has(keyOf(item)) ? false : (seen.add(keyOf(item)), true)));
    // `pick` / `keyOf` are stable by contract (module-level functions).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

export interface FeedListProps<T> {
  /** The infinite query (from `usePagedFeed`). */
  feed: Pick<
    UseInfiniteQueryResult<InfiniteData<unknown>>,
    'isPending' | 'isError' | 'error' | 'refetch' | 'isRefetching' | 'hasNextPage' | 'isFetchingNextPage' | 'isFetchNextPageError' | 'fetchNextPage'
  >;
  items: readonly T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number) => ReactElement;
  /** 1 = full-width rows, 2 = the card grid (cells get the page gutters). */
  numColumns?: 1 | 2;
  header?: ReactElement | null;
  /** One placeholder cell; six are shown while the first page loads. */
  skeleton?: ReactElement;
  emptyIcon?: IconName;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  /** Replaces the default empty state altogether (e.g. the section's "List yours" state). */
  emptyComponent?: ReactElement;
  /** Extra refetches on pull-to-refresh. */
  onRefreshExtra?: () => Promise<unknown>;
  endText?: string;
}

const GAP = 12;
const SKELETONS = [0, 1, 2, 3, 4, 5];

/**
 * A page-numbered API feed as a FlashList: skeletons, infinite scroll, pull to
 * refresh, empty and error states (with retry), "could not load more".
 * The generic sibling of `ListingGrid` — every section's feed uses it.
 */
export function FeedList<T>({
  feed,
  items,
  keyOf,
  renderItem,
  numColumns = 1,
  header,
  skeleton,
  emptyIcon = 'search-outline',
  emptyTitle = 'Nothing here yet',
  emptyMessage,
  emptyActionLabel,
  onEmptyAction,
  emptyComponent,
  onRefreshExtra,
  endText = 'You have seen everything here.',
}: FeedListProps<T>) {
  const t = useTheme();
  const s = useStyles();
  const { refetch } = feed;
  const refresh = usePullToRefresh(useCallback(() => Promise.all([refetch(), onRefreshExtra?.()]), [refetch, onRefreshExtra]));
  const grid = numColumns === 2;

  const footer = feed.isFetchingNextPage ? (
    <ActivityIndicator color={t.colors.brand} style={s.footer} />
  ) : feed.isFetchNextPageError ? (
    <ErrorState error={feed.error} title="Could not load more" onRetry={() => void feed.fetchNextPage()} />
  ) : items.length > 0 && !feed.hasNextPage ? (
    <Text variant="caption" align="center" style={s.footer}>
      {endText}
    </Text>
  ) : null;

  const empty = feed.isPending ? (
    <View style={grid ? s.skeletonGrid : s.skeletonList}>
      {SKELETONS.map((i) => (
        <View key={i} style={grid ? s.skeletonCell : s.skeletonRow}>
          {skeleton ?? <Skeleton height={grid ? 220 : 96} radius={16} />}
        </View>
      ))}
    </View>
  ) : feed.isError ? (
    <ErrorState error={feed.error} onRetry={() => void feed.refetch()} retrying={feed.isRefetching} />
  ) : (
    (emptyComponent ?? <EmptyState icon={emptyIcon} title={emptyTitle} message={emptyMessage} actionLabel={emptyActionLabel} onAction={onEmptyAction} />)
  );

  return (
    <FlashList
      data={items as T[]}
      numColumns={numColumns}
      keyExtractor={keyOf}
      renderItem={({ item, index }) => <View style={grid ? [s.cell, index % 2 === 0 ? s.cellLeft : s.cellRight] : s.row}>{renderItem(item, index)}</View>}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      onEndReached={() => {
        if (feed.hasNextPage && !feed.isFetchingNextPage && !feed.isFetchNextPageError) void feed.fetchNextPage();
      }}
      onEndReachedThreshold={0.6}
      refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} tintColor={t.colors.brand} colors={[t.colors.brand]} progressBackgroundColor={t.colors.surface} />}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={s.content}
    />
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingBottom: t.spacing.xxxl },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: GAP },
  cell: { flex: 1, paddingBottom: GAP },
  cellLeft: { paddingLeft: t.layout.screenPadding, paddingRight: GAP / 2 },
  cellRight: { paddingRight: t.layout.screenPadding, paddingLeft: GAP / 2 },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: t.layout.screenPadding - GAP / 2 },
  skeletonCell: { width: '50%', paddingHorizontal: GAP / 2, paddingBottom: GAP },
  skeletonList: { paddingHorizontal: t.layout.screenPadding },
  skeletonRow: { paddingBottom: GAP },
  footer: { paddingVertical: t.spacing.xl },
}));
