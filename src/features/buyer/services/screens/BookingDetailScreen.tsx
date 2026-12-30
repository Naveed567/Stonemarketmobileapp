import { Image } from 'expo-image';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { errorMessage, isApiError } from '@/api';
import { PhotoViewer, Section, SpecTable, StackHeader, ThreadView, VerticalGate, formatDate, formatDateTime, useTeamContact } from '@/features/buyer/kit';
import { SignInPrompt } from '@/features/common/ComingSoon';
import { useRefetchOnNotification } from '@/features/notifications';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { appRoutes, idFromListingParam } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Avatar, Badge, Banner, Button, Card, Divider, EmptyState, ErrorState, IconButton, Input, Screen, SegmentedControl, Sheet, Skeleton, Text, showToast, usePullToRefresh } from '@/ui';

import { servicesKeys, useBooking, useCancelBooking, useConfirmCompletion, useSendBookingMessage } from '../api';
import { BookingSteps } from '../components/BookingProgress';
import { ProviderReviewForm } from '../components/ProviderReviewForm';
import {
  BOOKING_CLOSED_NOTE,
  CANCEL_NOTE,
  bookingClosed,
  bookingStatusMeta,
  bookingSubtitle,
  bookingTimeline,
  bookingTitle,
  canCancelBooking,
  canConfirmCompletion,
  providerPendingNote,
  providerSlug,
  quoteLines,
  reviewStatusLine,
  toBookingThread,
} from '../model';
import type { BuyerBooking } from '../types';

type Tab = 'booking' | 'messages';

/**
 * /bookings/[id] — one booking from the buyer's seat: progress, the quote
 * (labour, materials, total, advance — never the fee), the provider once
 * StoneMarket assigned one (first name and photo; the API never sends a
 * phone), confirm completion / cancel, rating a finished job, and the thread
 * shared with StoneMarket.
 */
export function BookingDetailScreen() {
  return (
    <VerticalGate vertical="services">
      <BookingDetail />
    </VerticalGate>
  );
}

function BookingDetail() {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const signedIn = useIsSignedIn('buyer');
  const team = useTeamContact();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = idFromListingParam(params.id);
  const query = useBooking(id, focused);
  const send = useSendBookingMessage(id ?? '');
  const { refetch } = query;
  const refresh = usePullToRefresh(() => refetch());
  useRefetchOnNotification('buyer', servicesKeys.bookings());
  const [tab, setTab] = useState<Tab>('booking');
  const booking = query.data;
  const fallback = appRoutes.bookings;

  if (!signedIn)
    return (
      <Screen header={<StackHeader title="Booking" fallback={appRoutes.services()} />}>
        <SignInPrompt role="buyer" icon="hammer-outline" title="Sign in to see this booking" message="Your bookings, quotes and the messages from StoneMarket are kept in your account." />
      </Screen>
    );

  if (!booking) {
    const missing = !id || (query.isError && isApiError(query.error) && (query.error.isNotFound || query.error.status === 403));
    return (
      <Screen header={<StackHeader title="Booking" fallback={fallback} />}>
        {missing ? (
          <EmptyState icon="hammer-outline" title="Booking not found" message="This booking may belong to another account." actionLabel="Back to my bookings" onAction={() => router.replace(href(fallback))} />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />
        ) : (
          <View style={s.loading}>
            <Skeleton height={110} radius={20} />
            <Skeleton height={260} radius={20} />
            <Skeleton height={140} radius={20} />
          </View>
        )}
      </Screen>
    );
  }

  const title = bookingTitle(booking);
  const count = booking.messages.length;
  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={
        <StackHeader
          title={title}
          subtitle={booking.refNumber ?? 'Service booking'}
          fallback={fallback}
          right={
            team.whatsappNumber ? (
              <IconButton icon="logo-whatsapp" accessibilityLabel="Ask StoneMarket on WhatsApp" variant="surface" onPress={() => team.openWhatsApp(`Assalam o alaikum, about my service booking ${booking.refNumber ?? ''} (${title}) — `)} />
            ) : undefined
          }
        />
      }
    >
      <SegmentedControl<Tab>
        segments={[
          { value: 'booking', label: 'Booking', icon: 'clipboard-outline' },
          { value: 'messages', label: count ? `Messages (${count})` : 'Messages', icon: 'chatbubbles-outline' },
        ]}
        value={tab}
        onChange={setTab}
        accessibilityLabel="Booking or messages"
        style={s.tabs}
      />
      {tab === 'messages' ? (
        <ThreadView
          messages={toBookingThread(booking.messages)}
          onSend={(text) => send.mutateAsync(text)}
          closed={bookingClosed(booking.status)}
          closedNote={BOOKING_CLOSED_NOTE}
          placeholder="Message StoneMarket…"
          refreshing={refresh.refreshing}
          onRefresh={refresh.onRefresh}
        />
      ) : (
        <KeyboardAwareScrollView bottomOffset={24} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content} refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}>
          <BookingBody booking={booking} onOpenMessages={() => setTab('messages')} />
        </KeyboardAwareScrollView>
      )}
    </Screen>
  );
}

function BookingBody({ booking: b, onOpenMessages }: { booking: BuyerBooking; onOpenMessages: () => void }) {
  const s = useStyles();
  const router = useRouter();
  const status = bookingStatusMeta(b.status);
  const subtitle = bookingSubtitle({ ...b, provider: null });
  const lines = quoteLines(b.quote);
  const timeline = bookingTimeline(b.statusHistory);
  const confirm = useConfirmCompletion(b.id);
  const cancel = useCancelBooking(b.id);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [photoAt, setPhotoAt] = useState<number | null>(null);
  const providerPath = b.provider ? providerSlug({ id: '', path: b.provider.path }) : '';
  const last = b.messages[b.messages.length - 1];

  const confirmDone = () =>
    confirm.mutate(undefined, {
      onSuccess: () => {
        haptic('success');
        showToast({ kind: 'success', message: 'Thanks — completion confirmed.' });
      },
      onError: (e) => showToast({ kind: 'error', message: errorMessage(e) }),
    });
  const cancelNow = () =>
    cancel.mutate(reason, {
      onSuccess: () => {
        setCancelOpen(false);
        showToast({ kind: 'success', message: 'Booking cancelled.' });
      },
      onError: (e) => showToast({ kind: 'error', message: errorMessage(e) }),
    });

  return (
    <>
      <Card style={s.summary}>
        <View style={s.summaryTop}>
          <View style={s.flex}>
            <Text variant="subheading">{bookingTitle(b)}</Text>
            {subtitle ? <Text color="muted">{subtitle}</Text> : null}
          </View>
          <Badge label={status.label} tone={status.tone} />
        </View>
        <Text variant="caption">
          Requested {formatDate(b.createdAt)} · updated {formatDateTime(b.updatedAt)}
        </Text>
      </Card>

      <Section title="Progress">
        <Card>
          <BookingSteps booking={b} />
        </Card>
      </Section>

      <Section title="Your provider">
        <Card>
          {b.provider ? (
            <View style={s.provider}>
              <Avatar name={b.provider.firstName} uri={b.provider.photoUrl} size={52} />
              <View style={s.flex}>
                <Text variant="bodyStrong">{b.provider.firstName}</Text>
                <Text variant="caption">{b.provider.startDate ? `Starts ${formatDate(b.provider.startDate)}` : 'Start date to be confirmed'}</Text>
              </View>
              {providerPath ? <Button label="Profile" variant="secondary" size="sm" fullWidth={false} onPress={() => router.push(href(appRoutes.services(providerPath)))} /> : null}
            </View>
          ) : (
            <Text color="muted">{providerPendingNote(b)}</Text>
          )}
        </Card>
        {b.provider ? <Text variant="caption">Questions and changes go through StoneMarket — message us in this booking.</Text> : null}
      </Section>

      <Section title="Quote">
        {lines ? (
          <Card padded={false}>
            {lines.map((line, i) => (
              <View key={line.key}>
                {i > 0 ? <Divider /> : null}
                <View style={s.quoteRow} accessible accessibilityLabel={`${line.label}: ${line.amount}${line.received === undefined ? '' : line.received ? ', received' : ', pending'}`}>
                  <Text color={line.strong ? 'ink' : 'muted'} variant={line.strong ? 'bodyStrong' : 'body'} style={s.flex}>
                    {line.label}
                  </Text>
                  <Text variant="bodyStrong">{line.amount}</Text>
                  {line.received === undefined ? null : <Badge label={line.received ? 'Received' : 'Pending'} tone={line.received ? 'success' : 'warning'} />}
                </View>
              </View>
            ))}
          </Card>
        ) : (
          <Card>
            <Text color="muted">StoneMarket is preparing your quote — usually within a day.</Text>
          </Card>
        )}
        {lines ? <Text variant="caption">Pay only to StoneMarket — never directly to a provider.</Text> : null}
        {canConfirmCompletion(b) ? <Button label="Confirm the work is done" icon="checkmark-circle-outline" loading={confirm.isPending} disabled={confirm.isPending} onPress={confirmDone} /> : null}
        {b.buyerConfirmedAt ? <Banner tone="success" message={`You confirmed completion on ${formatDate(b.buyerConfirmedAt)}.`} /> : null}
        {canCancelBooking(b.status) ? (
          <>
            <Button label="Cancel booking" variant="ghost" onPress={() => setCancelOpen(true)} />
            <Text variant="caption">{CANCEL_NOTE}</Text>
          </>
        ) : null}
      </Section>

      {b.review ? (
        <Section title="Your review">
          <Card>
            <Text accessibilityLabel={`${b.review.rating} out of 5 stars. ${reviewStatusLine(b.review)}`}>{reviewStatusLine(b.review)}</Text>
          </Card>
        </Section>
      ) : b.canReview ? (
        <Card>
          <ProviderReviewForm bookingId={b.id} providerName={b.provider?.firstName ?? 'your provider'} />
        </Card>
      ) : null}

      <Section title="Messages">
        <Card onPress={onOpenMessages} accessibilityLabel="Open the messages of this booking">
          <Text variant="caption">{last ? `${last.sender === 'buyer' ? 'You' : last.sender === 'admin' ? 'StoneMarket' : 'Provider'} · ${formatDateTime(last.createdAt)}` : 'No messages yet'}</Text>
          <Text numberOfLines={2}>{last ? toBookingThread([last])[0]?.body : 'Ask StoneMarket anything about this job — the quote, timing, materials.'}</Text>
          <Text variant="label" color="brand" style={s.openThread}>
            {bookingClosed(b.status) ? 'Read the conversation' : 'Open the conversation'}
          </Text>
        </Card>
      </Section>

      <Section title="Job details">
        <SpecTable
          rows={[
            ['City', b.city],
            ['Area / address', b.area],
            ['Approx. area', b.areaSqft ? `${b.areaSqft.toLocaleString('en-US')} sq ft` : null],
            ['Stone', b.stoneText],
            ['Preferred start', b.preferredDate ? formatDate(b.preferredDate) : null],
            ['Start date', b.startDate ? formatDate(b.startDate) : null],
            ['Provider', b.letStoneMarketChoose ? 'Chosen by StoneMarket' : null],
            ['Notes', b.notes],
          ]}
        />
        {b.sitePhotoUrls.length ? (
          <View style={s.photos}>
            {b.sitePhotoUrls.map((uri, i) => (
              <Pressable key={uri} accessibilityRole="imagebutton" accessibilityLabel={`Site photo ${i + 1} of ${b.sitePhotoUrls.length}. Open full screen`} onPress={() => setPhotoAt(i)} style={s.photo}>
                <Image source={{ uri }} style={s.photoImage} contentFit="cover" transition={150} />
              </Pressable>
            ))}
          </View>
        ) : null}
        {b.linkedOrderId && (b.linkedOrderVertical === 'stone' || b.linkedOrderVertical === 'furniture') ? (
          <Button
            label="View the linked order"
            variant="ghost"
            icon="receipt-outline"
            onPress={() => router.push(href(appRoutes.order(b.linkedOrderId ?? '', b.linkedOrderVertical === 'furniture' ? 'furniture' : 'stone')))}
          />
        ) : null}
      </Section>

      {timeline.length ? (
        <Section title="Booking history">
          <Card>
            {timeline.map((entry, i) => (
              <View key={entry.key} style={s.event} accessible accessibilityLabel={`${entry.label}, ${formatDateTime(entry.at)}${entry.note ? `. ${entry.note}` : ''}`}>
                <View style={s.eventRail}>
                  <View style={[s.eventDot, entry.latest && s.eventDotOn]} />
                  {i < timeline.length - 1 ? <View style={s.eventLine} /> : null}
                </View>
                <View style={s.eventText}>
                  <Text variant="bodyStrong">{entry.label}</Text>
                  <Text variant="caption">{formatDateTime(entry.at)}</Text>
                  {entry.note ? <Text color="muted">{entry.note}</Text> : null}
                </View>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      <PhotoViewer visible={photoAt !== null} photos={b.sitePhotoUrls} initialIndex={photoAt ?? 0} title="Site photo" onClose={() => setPhotoAt(null)} />
      <Sheet
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this booking?"
        description={CANCEL_NOTE}
        footer={
          <>
            <Button label={cancel.isPending ? 'Cancelling…' : 'Cancel booking'} variant="danger" loading={cancel.isPending} disabled={cancel.isPending} onPress={cancelNow} />
            <Button label="Keep the booking" variant="ghost" onPress={() => setCancelOpen(false)} />
          </>
        }
      >
        <Input label="Reason" optional value={reason} onChangeText={setReason} placeholder="Tell us why (it helps the team)" multiline numberOfLines={3} maxLength={500} />
      </Sheet>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  tabs: { marginHorizontal: t.layout.screenPadding, marginBottom: t.spacing.md },
  content: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.xxxl, gap: t.spacing.xl },
  loading: { gap: t.spacing.md, paddingTop: t.spacing.lg },
  summary: { gap: t.spacing.md },
  summaryTop: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  provider: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  quoteRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  openThread: { marginTop: t.spacing.sm },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  photo: { width: 72, height: 72, borderRadius: t.radii.sm, overflow: 'hidden', backgroundColor: t.colors.surfaceAlt },
  photoImage: { width: '100%', height: '100%' },
  event: { flexDirection: 'row', gap: t.spacing.md },
  eventRail: { width: 12, alignItems: 'center', paddingTop: 6 },
  eventDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: t.colors.lineStrong },
  eventDotOn: { backgroundColor: t.colors.brand },
  eventLine: { flex: 1, width: 2, marginTop: 4, backgroundColor: t.colors.line },
  eventText: { flex: 1, gap: 1, paddingBottom: t.spacing.lg },
}));
