import { FlashList } from '@shopify/flash-list';
import { useIsFocused, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, View } from 'react-native';

import { StackHeader, VerticalGate, formatStamp } from '@/features/buyer/kit';
import { SignInPrompt } from '@/features/common/ComingSoon';
import { useRefetchOnNotification } from '@/features/notifications';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, EmptyState, ErrorState, Icon, IconButton, Screen, Skeleton, Text, usePullToRefresh } from '@/ui';

import { servicesKeys, useBookings } from '../api';
import { BookingProgressBar } from '../components/BookingProgress';
import { bookingStatusMeta, bookingSubtitle, bookingTitle, quoteSummary } from '../model';
import type { BuyerBooking } from '../types';

const SKELETONS = [0, 1, 2];

/**
 * /bookings — the buyer's service bookings: status, the quote once StoneMarket
 * sent it, and the provider's first name once one is assigned. Tap → the
 * booking with its progress, quote and thread.
 */
export function BookingsScreen() {
  return (
    <VerticalGate vertical="services">
      <Bookings />
    </VerticalGate>
  );
}

function Bookings() {
  const signedIn = useIsSignedIn('buyer');
  if (!signedIn) {
    return (
      <Screen header={<StackHeader title="My service bookings" fallback={appRoutes.services()} />}>
        <SignInPrompt role="buyer" icon="hammer-outline" title="Sign in to follow your bookings" message="Quotes, progress and the provider once assigned are kept in your account." />
      </Screen>
    );
  }
  return <BookingList />;
}

function BookingList() {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const query = useBookings(focused);
  const { refetch } = query;
  const refresh = usePullToRefresh(useCallback(() => refetch(), [refetch]));
  useRefetchOnNotification('buyer', servicesKeys.bookings());
  const rows = query.data ?? [];
  const open = useCallback((b: BuyerBooking) => router.push(href(appRoutes.booking(b.id))), [router]);
  const browse = () => router.push(href(appRoutes.services()));

  const empty = query.isPending ? (
    <View style={s.skeletons}>
      {SKELETONS.map((i) => (
        <Skeleton key={i} height={128} radius={20} />
      ))}
    </View>
  ) : query.isError ? (
    <ErrorState error={query.error} title="Could not load your bookings" onRetry={() => void refetch()} retrying={query.isRefetching} />
  ) : (
    <EmptyState
      icon="hammer-outline"
      title="No bookings yet"
      message="Book fixing, polishing, cutting or transport through StoneMarket — quote first, advance held, balance after you confirm."
      actionLabel="Find a provider"
      onAction={browse}
    />
  );

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={<StackHeader title="My service bookings" fallback={appRoutes.services()} right={<IconButton icon="search-outline" accessibilityLabel="Browse providers" variant="surface" onPress={browse} />} />}
    >
      <FlashList
        data={rows}
        keyExtractor={(b) => b.id}
        renderItem={({ item }) => (
          <View style={s.cell}>
            <BookingCard booking={item} onPress={open} />
          </View>
        )}
        ListHeaderComponent={
          <View style={s.managed}>
            <Icon name="shield-checkmark" size={15} color="brand" />
            <Text variant="caption" style={s.flex}>
              Every booking is quoted and managed by the StoneMarket team — you never pay a provider directly.
            </Text>
          </View>
        }
        ListEmptyComponent={empty}
        refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      />
    </Screen>
  );
}

function BookingCard({ booking: b, onPress }: { booking: BuyerBooking; onPress: (booking: BuyerBooking) => void }) {
  const s = useStyles();
  const status = bookingStatusMeta(b.status);
  const title = bookingTitle(b);
  const subtitle = bookingSubtitle(b);
  const quote = quoteSummary(b.quote);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[b.refNumber, title, subtitle, status.label, quote].filter(Boolean).join(', ')}
      accessibilityHint="Opens the booking"
      onPress={() => onPress(b)}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
    >
      <View style={s.cardTop}>
        <View style={s.flex}>
          {b.refNumber ? (
            <Text variant="overline" color="brand">
              {b.refNumber}
            </Text>
          ) : null}
          <Text variant="bodyStrong" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>
      <BookingProgressBar status={b.status} />
      <View style={s.cardBottom}>
        <Text variant="label" color={quote ? 'ink' : 'muted'} numberOfLines={1} style={s.flex}>
          {quote ?? 'Quote on its way'}
        </Text>
        <Text variant="caption" color="subtle">
          {formatStamp(b.updatedAt)}
        </Text>
        <Icon name="chevron-forward" size={16} color="subtle" />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  content: { paddingBottom: t.spacing.xxxl },
  managed: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs + 2, paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
  cell: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
  skeletons: { gap: t.spacing.md, paddingHorizontal: t.layout.screenPadding },
  card: { gap: t.spacing.md, padding: t.spacing.lg, borderRadius: t.radii.card, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface },
  pressed: { opacity: 0.88 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}));
