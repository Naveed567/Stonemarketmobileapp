import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { EmptyState, Input, Screen, Text, usePullToRefresh } from '@/ui';

import { ItemCard, LineGate, ListSkeleton, QueryView, StackHeader, TabChips, matchesSearch, timeAgo } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useMyFixer, useProviderBookings } from '../api';
import { ACTION_COPY, BOOKING_FILTERS, bookingStatusMeta, bookingSubtitle, bookingTitle, countByBookingFilter, inBookingFilter, payoutText, providerActions, type BookingFilterKey } from '../bookings-model';
import type { ProviderBooking } from '../types';

/** What the provider should do next, else when the booking last changed. Never a buyer's name or number. */
const noteOf = (b: ProviderBooking): { text: string; tone: 'muted' | 'warning' } => {
  const next = providerActions(b)[0];
  if (next) return { text: `${ACTION_COPY[next].label} — open the booking`, tone: 'warning' };
  return { text: `Updated ${timeAgo(b.updatedAt)}`, tone: 'muted' };
};

function BookingsList({ enabled }: { enabled: boolean }) {
  const s = useStyles();
  const router = useRouter();
  const query = useProviderBookings(enabled);
  const refresh = usePullToRefresh(query.refetch);
  const [tab, setTab] = useState<BookingFilterKey>('all');
  const [search, setSearch] = useState('');

  return (
    <QueryView query={query} skeleton={<ListSkeleton />}>
      {(all) => {
        const counts = countByBookingFilter(all);
        const visible = all.filter((b) => inBookingFilter(b.status, tab) && matchesSearch(search, b.refNumber, bookingTitle(b), b.city, b.stoneText));
        return (
          <FlashList
            data={visible}
            keyExtractor={(b) => b.id}
            refreshing={refresh.refreshing}
            onRefresh={refresh.onRefresh}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.content}
            ListHeaderComponent={
              all.length ? (
                <View style={s.head}>
                  <TabChips tabs={BOOKING_FILTERS.map((f) => ({ key: f.key, label: f.label, count: counts[f.key] }))} value={tab} onChange={setTab} />
                  <View style={s.padded}>
                    <Input placeholder="Search by number, city or stone" icon="search-outline" value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" accessibilityLabel="Search your bookings" />
                    <Text variant="caption">StoneMarket holds the buyer&apos;s advance; your payout is labour minus the fee on the quote.</Text>
                  </View>
                </View>
              ) : null
            }
            ListEmptyComponent={
              all.length ? (
                <EmptyState icon="search-outline" title="Nothing here" message={search.trim() ? 'No booking matches your search in this tab.' : 'Nothing in this tab.'} />
              ) : (
                <EmptyState icon="briefcase-outline" title="No bookings yet" message="Once a buyer books you and StoneMarket quotes the job, it appears here." />
              )
            }
            renderItem={({ item: b }) => {
              const note = noteOf(b);
              return (
                <View style={s.row}>
                  <ItemCard
                    title={bookingTitle(b)}
                    subtitle={bookingSubtitle(b)}
                    price={payoutText(b.quote)}
                    coverUrl={b.sitePhotoUrls[0]}
                    placeholderIcon="briefcase-outline"
                    status={bookingStatusMeta(b.status)}
                    note={note.text}
                    noteTone={note.tone}
                    onPress={() => router.push(href(sellerRoutes.servicesBooking(b.id)))}
                  />
                </View>
              );
            }}
          />
        );
      }}
    </QueryView>
  );
}

function Bookings() {
  const router = useRouter();
  // `GET /api/fixers/bookings` answers 404 until the provider profile exists — ask only then.
  const me = useMyFixer();
  return (
    <Screen mode="fixed" edges={['top']} header={<StackHeader title="Bookings" subtitle="Quotes to accept and jobs to do" fallback={sellerRoutes.services} />}>
      <QueryView query={me} skeleton={<ListSkeleton />}>
        {(data) =>
          data.fixer ? (
            <BookingsList enabled />
          ) : (
            <EmptyState
              icon="hammer-outline"
              title="Create your provider profile first"
              message="Bookings reach you once your provider page is live."
              actionLabel="Create profile"
              onAction={() => router.push(href(sellerRoutes.servicesProfile))}
            />
          )
        }
      </QueryView>
    </Screen>
  );
}

/** Bookings addressed to this provider, quoted onwards (web: `/dashboard/services/bookings`). */
export function BookingsListScreen() {
  return (
    <LineGate line="services">
      <Bookings />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingBottom: t.spacing.xxxl },
  head: { gap: t.spacing.xs, paddingBottom: t.spacing.sm },
  padded: { gap: t.spacing.md, paddingHorizontal: t.layout.screenPadding },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
}));
