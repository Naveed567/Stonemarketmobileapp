import { useNetInfo } from '@react-native-community/netinfo';
import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, AppState, FlatList, Share, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StackHeader, useGoBack } from '@/features/buyer/kit';
import { useListing } from '@/features/listings/api';
import { useCityStore } from '@/features/listings/city-store';
import { formatListingPrice } from '@/features/listings/format';
import type { PublicListing } from '@/features/listings/types';
import { trackCta, trackEvent } from '@/lib/analytics';
import { href, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { EmptyState, ErrorState, Icon, IconButton, Screen, Skeleton, Text } from '@/ui';

import { reelKeys, recordReelSignal, useReelsFeed } from '../api';
import { ReelItem } from '../components/ReelItem';
import { activeIndexAt, autoplayAllowed, reelItems, shouldLoadMore, startIdOf } from '../model';

const subscribeAppState = (onChange: () => void) => {
  const sub = AppState.addEventListener('change', onChange);
  return () => sub.remove();
};
const appIsActive = () => AppState.currentState === 'active';

const VIEWABILITY = { itemVisiblePercentThreshold: 80 } as const;
const keyOf = (listing: PublicListing) => listing.id;

/**
 * /reels — the full-screen vertical video feed (`GET /api/recommend/reels`,
 * the endpoint the site's Reels uses). `?start=<listing id>` opens on that
 * listing. One video player exists at a time (the visible reel), muted until
 * the buyer unmutes; playback stops when the screen is covered or the app
 * goes to the background. On mobile data nothing plays until tapped.
 */
export function ReelsScreen() {
  const params = useLocalSearchParams<{ start?: string | string[] }>();
  const startId = startIdOf(params.start);
  return <Reels key={startId ?? 'feed'} startId={startId} />;
}

function Reels({ startId }: { startId: string | null }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const city = useCityStore((st) => st.city);
  const setCity = useCityStore((st) => st.setCity);
  const start = useListing(startId);
  const feed = useReelsFeed(city, startId);
  // The start listing leads the feed, so the rows are held back until it has answered (found or not).
  const startSettled = !startId || !start.isPending;
  const pages = feed.data?.pages;
  const items = useMemo(() => reelItems<PublicListing>(start.data ?? null, pages?.map((p) => p.listings)), [start.data, pages]);

  const header = <StackHeader title="Reels" subtitle={city ?? undefined} fallback={appRoutes.buyerHome} />;

  if (!items.length || !startSettled) {
    if (feed.isPending || !startSettled)
      return (
        <Screen header={header}>
          <Skeleton height={520} radius={16} />
        </Screen>
      );
    if (feed.isError)
      return (
        <Screen header={header}>
          <ErrorState error={feed.error} onRetry={() => void feed.refetch()} retrying={feed.isRefetching} />
        </Screen>
      );
    return (
      <Screen header={header}>
        <EmptyState
          icon="videocam-outline"
          title={city ? `No videos in ${city}` : 'No videos yet'}
          message={city ? 'Try another city or browse all cities.' : 'New stone videos are added daily — check back soon.'}
          actionLabel={city ? 'Show all cities' : 'Browse stone'}
          onAction={() => (city ? setCity(null) : router.replace(href(appRoutes.search())))}
        />
      </Screen>
    );
  }

  return (
    <ReelPager
      // A new city is a new feed: back to the top reel.
      key={city ?? ''}
      items={items}
      city={city}
      hasMore={!!feed.hasNextPage}
      loadingMore={feed.isFetchingNextPage}
      onLoadMore={() => void feed.fetchNextPage()}
      onStartOver={() => void queryClient.resetQueries({ queryKey: reelKeys.feed(city, startId) })}
    />
  );
}

interface ReelPagerProps {
  items: readonly PublicListing[];
  city: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  /** Throws the loaded pages away and asks for a fresh feed. */
  onStartOver: () => void;
}

function ReelPager({ items, city, hasMore, loadingMore, onLoadMore, onStartOver }: ReelPagerProps) {
  const s = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const goBack = useGoBack(appRoutes.buyerHome);
  const focused = useIsFocused();
  const appActive = useSyncExternalStore(subscribeAppState, appIsActive, appIsActive);
  const autoplay = autoplayAllowed(useNetInfo());
  const [size, setSize] = useState({ width: window.width, height: window.height });
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const count = items.length;

  // Nearing the end of what is loaded → the next page (ranked with the taste as it is now).
  useEffect(() => {
    if (hasMore && !loadingMore && shouldLoadMore(activeIndex, count)) onLoadMore();
    // `onLoadMore` is a fresh closure every render; the values above decide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, count, hasMore, loadingMore]);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);
  const open = useCallback(
    (listing: PublicListing) => {
      recordReelSignal(listing.id, { kind: 'details' });
      router.push(href(appRoutes.listing(listing)));
    },
    [router],
  );
  const share = useCallback((listing: PublicListing) => {
    recordReelSignal(listing.id, { kind: 'share' });
    trackEvent('listing_shared', { listingId: listing.id, meta: { from: 'reel', method: 'native', vertical: 'stone' } });
    trackCta(listing.id, 'share', 'stone');
    void Share.share({ message: `${listing.title} — ${formatListingPrice(listing)}\n${webUrl('buyer', appRoutes.listing(listing))}?utm_source=app_share` }).catch(() => undefined);
  }, []);
  const onViewable = useCallback(({ viewableItems }: { viewableItems: readonly { index: number | null | undefined; isViewable: boolean }[] }) => {
    const index = viewableItems.find((v) => v.isViewable && v.index != null)?.index;
    if (index != null) setActiveIndex(index);
  }, []);

  const atEnd = !hasMore && !loadingMore && activeIndex === count - 1 && count > 1;

  return (
    <View style={s.root} onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {focused ? <StatusBar style="light" /> : null}
      <FlatList
        data={items}
        keyExtractor={keyOf}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        windowSize={3}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        removeClippedSubviews
        getItemLayout={(_data, index) => ({ length: size.height, offset: size.height * index, index })}
        viewabilityConfig={VIEWABILITY}
        onViewableItemsChanged={onViewable}
        onMomentumScrollEnd={(e) => setActiveIndex(activeIndexAt(e.nativeEvent.contentOffset.y, size.height, count))}
        renderItem={({ item, index }) => (
          <ReelItem
            listing={item}
            width={size.width}
            height={size.height}
            active={index === activeIndex}
            focused={focused}
            appActive={appActive}
            autoplay={autoplay}
            muted={muted}
            bottomInset={insets.bottom}
            onToggleMute={toggleMute}
            onOpen={open}
            onShare={share}
          />
        )}
      />

      <View style={[s.topBar, { top: insets.top + 8 }]} pointerEvents="box-none">
        <IconButton icon="chevron-back" accessibilityLabel="Back" variant="overlay" onPress={goBack} />
        <View style={s.cityPill} accessible accessibilityLabel={city ? `Videos in ${city}` : 'Videos from all cities'}>
          <Icon name="location-outline" size={13} color="white" />
          <Text variant="label" color="white" numberOfLines={1}>
            {city ?? 'All cities'}
          </Text>
        </View>
        {atEnd ? <IconButton icon="refresh" accessibilityLabel="You have seen every video. Start over" variant="overlay" onPress={onStartOver} /> : <View style={s.spacer} />}
      </View>

      {loadingMore && activeIndex >= count - 1 ? (
        <View style={[s.loadingMore, { top: insets.top + 64 }]} pointerEvents="none">
          <ActivityIndicator color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.mediaBackdrop },
  topBar: { position: 'absolute', left: t.layout.screenPadding, right: t.layout.screenPadding, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.spacing.md },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
    paddingHorizontal: t.spacing.md,
    paddingVertical: 6,
    borderRadius: t.radii.pill,
    backgroundColor: 'rgba(10, 27, 19, 0.62)',
  },
  spacer: { width: 44 },
  loadingMore: { position: 'absolute', alignSelf: 'center' },
}));
