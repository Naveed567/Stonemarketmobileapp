import { Image } from 'expo-image';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { errorMessage, isApiError } from '@/api';
import { useRefetchOnNotification } from '@/features/notifications';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Banner, Card, EmptyState, Icon, Screen, Text, showToast, usePullToRefresh } from '@/ui';

import { FormSkeleton, LineGate, QueryView, StackHeader, Thread, inquiryStatusMeta } from '../../kit';
import { sellerRoutes } from '../../routes';
import { sellerInquiryKeys, useSellerInquiry, useSendSellerMessage } from '../api';
import { CLOSED_NOTE, PRIVACY_NOTE, SENDER_LABELS, inquiryPriceLabel, inquiryTitle, isConverted, isThreadClosed, quantityLine, toThreadMessages } from '../model';
import type { InquiryVertical, SellerInquiry } from '../types';

/** /dashboard/inquiries/[id] — a stone thread. */
export function StoneInquiryThreadScreen() {
  return <InquiryThread vertical="stone" />;
}

/** /dashboard/inquiries/furniture/[id] */
export function FurnitureInquiryThreadScreen() {
  return (
    <LineGate line="furniture">
      <InquiryThread vertical="furniture" />
    </LineGate>
  );
}

/** /dashboard/inquiries/supplies/[id] */
export function SuppliesInquiryThreadScreen() {
  return (
    <LineGate line="supplies">
      <InquiryThread vertical="supplies" />
    </LineGate>
  );
}

const idOf = (param: string | string[] | undefined): string | null => {
  const value = Array.isArray(param) ? param[0] : param;
  return value && /^[A-Za-z0-9_-]{1,80}$/.test(value) ? value : null;
};

/**
 * One forwarded inquiry: the listing it is about, the whole conversation
 * (buyer · StoneMarket team · you) and a reply box. The buyer is only ever
 * "Buyer (via StoneMarket)". A closed thread (stone / furniture `closed`,
 * supplies `won` / `lost`) has no composer. Re-read every 20 s while in front
 * and whenever a notification arrives.
 */
function InquiryThread({ vertical }: { vertical: InquiryVertical }) {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = idOf(params.id);
  const back = sellerRoutes.inquiries(vertical);
  const query = useSellerInquiry(vertical, id, focused);
  const send = useSendSellerMessage(vertical, id ?? '');
  const { refetch } = query;
  const refresh = usePullToRefresh(() => refetch());
  useRefetchOnNotification('seller', sellerInquiryKeys.thread(vertical, id ?? ''));
  const inquiry = query.data;

  // Not forwarded (403), someone else's (403) or gone (404): say so instead of offering a retry.
  const refused = !inquiry && (!id || (isApiError(query.error) && (query.error.isNotFound || query.error.status === 403)));
  if (refused) {
    return (
      <Screen mode="fixed" header={<StackHeader title="Inquiry" fallback={back} />}>
        <EmptyState
          icon="chatbubbles-outline"
          title="This inquiry is not open to you"
          message={query.error ? errorMessage(query.error) : 'StoneMarket shares an inquiry with you once it is checked.'}
          actionLabel="Back to inquiries"
          onAction={() => router.replace(href(back))}
        />
      </Screen>
    );
  }

  return (
    <Screen
      mode="form"
      header={<StackHeader title={inquiry ? inquiryTitle(inquiry) : 'Inquiry'} subtitle={inquiry?.refNumber} fallback={back} />}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      contentStyle={s.content}
    >
      <QueryView query={query} skeleton={<FormSkeleton />}>
        {(row) => (
          <>
            <ListingSummary inquiry={row} vertical={vertical} />
            <Banner tone="info" icon="shield-checkmark-outline" message={PRIVACY_NOTE} />
            <Thread
              messages={toThreadMessages(row.messages)}
              me="seller"
              senderLabels={SENDER_LABELS}
              closedReason={isThreadClosed(row.status) ? CLOSED_NOTE : null}
              sending={send.isPending}
              placeholder="Reply with availability and your best price…"
              onSend={(body) =>
                send.mutateAsync(body).catch((e: unknown) => {
                  // "This inquiry is closed" and the like — the kit keeps the draft.
                  showToast({ kind: 'error', message: errorMessage(e, 'Could not send your reply.') });
                  throw e;
                })
              }
            />
            {isConverted(row.status) && vertical !== 'supplies' ? (
              <Banner
                tone="success"
                title="This inquiry became an order"
                message="Track it in Orders."
                actionLabel="Open orders"
                onAction={() => router.push(href(sellerRoutes.orders(vertical === 'furniture' ? 'furniture' : 'stone')))}
              />
            ) : null}
          </>
        )}
      </QueryView>
    </Screen>
  );
}

function ListingSummary({ inquiry, vertical }: { inquiry: SellerInquiry; vertical: InquiryVertical }) {
  const s = useStyles();
  const status = inquiryStatusMeta(inquiry.status);
  const { listing } = inquiry;
  const price = inquiryPriceLabel(vertical, listing);
  const asked = quantityLine(vertical, inquiry);
  return (
    <Card style={s.listing} accessibilityLabel={[inquiryTitle(inquiry), price, listing?.city, status.label].filter(Boolean).join(', ')}>
      <View style={s.thumb}>
        {listing?.coverUrl ? <Image source={{ uri: listing.coverUrl }} style={s.thumbImage} contentFit="cover" accessibilityIgnoresInvertColors /> : <Icon name="image-outline" size={22} color="subtle" />}
      </View>
      <View style={s.listingText}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {listing?.title || inquiryTitle(inquiry)}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {[price, listing?.city].filter(Boolean).join(' · ') || 'This listing was removed'}
        </Text>
        {asked ? (
          <Text variant="caption" numberOfLines={1}>
            {asked}
          </Text>
        ) : null}
        <View style={s.badge}>
          <Badge label={status.label} tone={status.tone} />
        </View>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.md, paddingTop: t.spacing.sm },
  listing: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  thumb: { width: 56, height: 56, borderRadius: t.radii.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  thumbImage: { width: '100%', height: '100%' },
  listingText: { flex: 1, gap: 2 },
  badge: { flexDirection: 'row', marginTop: 2 },
}));
