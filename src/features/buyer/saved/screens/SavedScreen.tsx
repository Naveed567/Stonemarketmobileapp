import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { SignInPrompt } from '@/features/common/ComingSoon';
import { TabHeader } from '@/features/common/TabHeader';
import { ListingCard, ListingCardSkeleton } from '@/features/listings/components/ListingCard';
import type { PublicListing } from '@/features/listings/types';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, EmptyState, ErrorState, Screen, usePullToRefresh } from '@/ui';

import { useSavedListings } from '../api';

const GAP = 12;
const SKELETONS = [0, 1, 2, 3];

/** The Saved tab: the buyer's saved stone as a grid; the heart on a card removes it (with Undo). */
export function SavedScreen() {
  const s = useStyles();
  const router = useRouter();
  const signedIn = useIsSignedIn('buyer');
  const saved = useSavedListings();
  const { refetch } = saved;
  const refresh = usePullToRefresh(useCallback(() => refetch(), [refetch]));
  const open = useCallback((listing: PublicListing) => router.push(href(appRoutes.listing(listing))), [router]);
  const count = saved.data?.length ?? 0;

  if (!signedIn) {
    return (
      <Screen edges={['top']} padded={false} header={<TabHeader title="Saved" />}>
        <SignInPrompt role="buyer" icon="heart-outline" title="Sign in to see your saved stone" message="Save listings from the feed and search so you can compare them later." />
      </Screen>
    );
  }

  const empty = saved.isPending ? (
    <View style={s.skeletonGrid}>
      {SKELETONS.map((i) => (
        <View key={i} style={s.skeletonCell}>
          <ListingCardSkeleton />
        </View>
      ))}
    </View>
  ) : saved.isError ? (
    <ErrorState error={saved.error} title="Could not load saved listings" onRetry={() => void saved.refetch()} retrying={saved.isRefetching} />
  ) : (
    <EmptyState
      icon="heart-outline"
      title="Nothing saved yet"
      message="Tap the heart on any listing to keep it here for easy comparison."
      actionLabel="Browse listings"
      onAction={() => router.push(href(appRoutes.buyerHome))}
    />
  );

  return (
    <Screen mode="fixed" edges={['top']} header={<TabHeader title="Saved" subtitle={count > 0 ? `${count} ${count === 1 ? 'listing' : 'listings'}` : undefined} />}>
      <FlashList
        data={saved.data ?? []}
        numColumns={2}
        keyExtractor={(l) => l.id}
        renderItem={({ item, index }) => (
          <View style={[s.cell, index % 2 === 0 ? s.cellLeft : s.cellRight]}>
            <ListingCard listing={item} onPress={open} showSave saveUndoable />
          </View>
        )}
        ListEmptyComponent={empty}
        refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.xxxl },
  cell: { flex: 1, paddingBottom: GAP },
  cellLeft: { paddingLeft: t.layout.screenPadding, paddingRight: GAP / 2 },
  cellRight: { paddingRight: t.layout.screenPadding, paddingLeft: GAP / 2 },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: t.layout.screenPadding - GAP / 2 },
  skeletonCell: { width: '50%', paddingHorizontal: GAP / 2, paddingBottom: GAP },
}));
