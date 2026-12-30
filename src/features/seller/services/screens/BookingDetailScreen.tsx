import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { errorMessage } from '@/api';
import { MediaViewer } from '@/features/media';
import { haptic } from '@/lib/haptics';
import { openExternal, whatsappUrl } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Banner, Button, Screen, Text, showToast, usePullToRefresh } from '@/ui';
import { BOOKING_RAIL } from '@shared/fixers-schema';

import { FormSkeleton, KeyValue, LineGate, QueryView, Section, StackHeader, Thread, Timeline, formatDate, type ThreadMessage } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useBookingAction, useProviderBooking, useSendBookingMessage } from '../api';
import {
  ACTION_COPY,
  ADDRESS_HIDDEN_TEXT,
  CONTACT_HIDDEN_TEXT,
  NOT_QUOTED_TEXT,
  THREAD_CLOSED_TEXT,
  bookingStatusMeta,
  bookingTitle,
  providerActions,
  quoteLines,
  railIndex,
  serviceLabel,
  telUrl,
  threadOpen,
  timelineEntries,
  waDigits,
  type ProviderAction,
} from '../bookings-model';
import type { BookingMessage, ProviderBooking } from '../types';

/** A message that is only files (sent from the web) still shows up in the thread. */
const threadMessages = (messages: readonly BookingMessage[]): ThreadMessage[] =>
  messages.map((m) => {
    const files = m.attachments?.length ?? 0;
    const note = files ? `[${files} attachment${files === 1 ? '' : 's'} — open StoneMarket on the web to view]` : '';
    return { id: m.id, sender: m.sender, body: [m.body, note].filter(Boolean).join('\n'), createdAt: m.createdAt };
  });

function Detail({ booking: b }: { booking: ProviderBooking }) {
  const s = useStyles();
  const act = useBookingAction(b.id);
  const send = useSendBookingMessage(b.id);
  const [photo, setPhoto] = useState<string | null>(null);

  const status = bookingStatusMeta(b.status);
  const rail = railIndex(b.status);
  const lines = quoteLines(b.quote);
  const actions = providerActions(b);

  const run = (action: ProviderAction) => {
    const copy = ACTION_COPY[action];
    Alert.alert(copy.confirmTitle, copy.confirmText, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: copy.label,
        onPress: () =>
          act.mutate(action, {
            onSuccess: () => {
              haptic('success');
              showToast({ kind: 'success', message: copy.done });
            },
            // The API's own words ("Only the assigned provider can do this", "Cannot move a booking from …").
            onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Could not update.') }),
          }),
      },
    ]);
  };

  const open = async (url: string) => {
    if (!(await openExternal(url))) showToast({ kind: 'error', message: 'Could not open that app.' });
  };

  return (
    <>
      <View style={s.statusRow}>
        <Badge label={status.label} tone={status.tone} />
        {b.providerAcceptedAt ? <Badge label={`Quote accepted ${formatDate(b.providerAcceptedAt)}`} tone="success" icon="checkmark-circle-outline" /> : null}
      </View>
      {b.cancelReason ? <Banner tone="danger" title={status.label} message={b.cancelReason} /> : null}
      {rail >= 0 ? (
        <View style={s.rail} accessibilityLabel={`Step ${rail + 1} of ${BOOKING_RAIL.length}: ${status.label}`}>
          {BOOKING_RAIL.map((step, i) => (
            <View key={step} style={[s.railStep, i <= rail && s.railStepDone]} />
          ))}
        </View>
      ) : null}

      <Section title="The job">
        <KeyValue label="Service" value={serviceLabel(b)} />
        <KeyValue label="City" value={b.city} />
        <KeyValue label="Address" value={b.buyer?.address ?? ADDRESS_HIDDEN_TEXT} />
        <KeyValue label="Area" value={b.areaSqft ? `${b.areaSqft} sq ft` : null} />
        <KeyValue label="Stone" value={b.stoneText} />
        <KeyValue label="Preferred date" value={formatDate(b.preferredDate)} />
        <KeyValue label="Start date" value={formatDate(b.startDate)} />
        {b.notes ? <Text selectable>{b.notes}</Text> : null}
        {b.sitePhotoUrls.length ? (
          <View style={s.photos}>
            {b.sitePhotoUrls.map((url, i) => (
              <Pressable key={url} accessibilityRole="imagebutton" accessibilityLabel={`Site photo ${i + 1}`} onPress={() => setPhoto(url)} style={s.photo}>
                <Image source={{ uri: url }} style={s.photoImage} contentFit="cover" transition={120} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </Section>

      <Section title="Buyer">
        {b.buyer ? (
          <>
            <KeyValue label="Name" value={b.buyer.firstName} strong />
            <KeyValue label="Phone" value={b.buyer.phone} />
            {b.buyer.phone ? (
              <View style={s.actions}>
                <Button label="Call" icon="call-outline" variant="secondary" size="sm" fullWidth={false} onPress={() => void open(telUrl(b.buyer!.phone))} />
                <Button label="WhatsApp" icon="logo-whatsapp" variant="secondary" size="sm" fullWidth={false} onPress={() => void open(whatsappUrl(waDigits(b.buyer!.phone)))} />
              </View>
            ) : null}
          </>
        ) : (
          <Text color="muted">{CONTACT_HIDDEN_TEXT}</Text>
        )}
      </Section>

      <Section title="Quote">
        {lines.length ? (
          lines.map((line) => (
            <View key={line.key} style={[s.quoteLine, line.key === 'payout' && s.quoteTotal]}>
              <Text color={line.tone === 'warning' ? 'warning' : line.tone === 'brand' ? 'brand' : 'ink'} style={s.quoteLabel}>
                {line.label}
              </Text>
              <Text variant={line.strong ? 'bodyStrong' : 'body'} color={line.tone === 'warning' ? 'warning' : line.tone === 'brand' ? 'brand' : 'ink'}>
                {line.value}
              </Text>
            </View>
          ))
        ) : (
          <Text color="muted">{NOT_QUOTED_TEXT}</Text>
        )}
        {actions.length ? (
          <View style={s.actions}>
            {actions.map((action, i) => (
              <Button
                key={action}
                label={ACTION_COPY[action].label}
                variant={i === 0 ? 'primary' : 'secondary'}
                size="sm"
                fullWidth={false}
                loading={act.isPending && act.variables === action}
                disabled={act.isPending}
                onPress={() => run(action)}
              />
            ))}
          </View>
        ) : null}
      </Section>

      <Section title="Thread with StoneMarket" card={false}>
        <Thread
          messages={threadMessages(b.messages)}
          me="seller"
          closedReason={threadOpen(b.status) ? null : THREAD_CLOSED_TEXT}
          onSend={(body) => send.mutateAsync(body).catch((e: unknown) => {
            showToast({ kind: 'error', message: errorMessage(e, 'Could not send.') });
            throw e;
          })}
          sending={send.isPending}
          placeholder="Message StoneMarket about this job"
        />
      </Section>

      {b.statusHistory.length ? (
        <Section title="History">
          <Timeline entries={timelineEntries(b.statusHistory)} />
        </Section>
      ) : null}

      <MediaViewer media={photo ? { type: 'image', url: photo } : null} onClose={() => setPhoto(null)} />
    </>
  );
}

function BookingLoader() {
  const s = useStyles();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const bookingId = typeof id === 'string' ? id : '';
  const query = useProviderBooking(bookingId);
  const refresh = usePullToRefresh(query.refetch);
  return (
    <Screen
      mode="form"
      header={<StackHeader title={query.data ? bookingTitle(query.data) : 'Booking'} fallback={sellerRoutes.servicesBookings} />}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      contentStyle={s.content}
    >
      <QueryView query={query} skeleton={<FormSkeleton />}>
        {(booking) => <Detail booking={booking} />}
      </QueryView>
    </Screen>
  );
}

/**
 * One booking from the provider's seat: the job, the quote with the StoneMarket
 * fee line, Accept / Start / Finished as the API allows, the thread. The
 * buyer's name, phone and address show only when the API sends them (from
 * `assigned`). Web: `/dashboard/services/bookings/[id]`.
 */
export function BookingDetailScreen() {
  return (
    <LineGate line="services">
      <BookingLoader />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.md },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  rail: { flexDirection: 'row', gap: 4 },
  railStep: { flex: 1, height: 6, borderRadius: 3, backgroundColor: t.colors.line },
  railStepDone: { backgroundColor: t.colors.brand },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  photo: { width: 84, height: 84, borderRadius: t.radii.md, overflow: 'hidden', backgroundColor: t.colors.surfaceAlt },
  photoImage: { width: '100%', height: '100%' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  quoteLine: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: t.spacing.md },
  quoteTotal: { paddingTop: t.spacing.md, borderTopWidth: 1, borderTopColor: t.colors.line },
  quoteLabel: { flex: 1 },
}));
