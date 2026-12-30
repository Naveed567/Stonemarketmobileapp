import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { isApiError } from '@/api';
import { useMobileConfig } from '@/config/hooks';
import { Section, SellerNote, SpecTable, StackHeader, formatDate, formatDateTime, useTeamContact } from '@/features/buyer/kit';
import { useReviewEligibility } from '@/features/buyer/reviews/api';
import { showReviewCta } from '@/features/buyer/reviews/model';
import { OrderServiceCta } from '@/features/buyer/services/components/OrderServiceCta';
import { SignInPrompt } from '@/features/common/ComingSoon';
import { useRefetchOnNotification } from '@/features/notifications';
import { href, openWeb, webUrl } from '@/navigation/links';
import { appRoutes, idFromListingParam } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Button, Card, Divider, EmptyState, ErrorState, IconButton, PriceText, Screen, Skeleton, Text, usePullToRefresh } from '@/ui';

import { orderKeys, useBuyerOrder } from '../api';
import { OrderSteps } from '../components/OrderProgress';
import { agreedPriceLabel, historyTimeline, money, orderStatusMeta, orderSubtitle, orderTitle, parseOrderVertical, paymentLines, safeProofUrl, showsRefundNote } from '../model';
import type { BuyerOrder, OrderVertical } from '../types';

/**
 * /orders/[id] (`?vertical=furniture` = a furniture order) — one order, read
 * only: where it stands, the agreed price, advance and balance, delivery, and
 * the status history. The seller is "Verified seller — <city>" and nothing
 * more; questions go to the StoneMarket desk.
 */
export function OrderDetailScreen() {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const signedIn = useIsSignedIn('buyer');
  const team = useTeamContact();
  const params = useLocalSearchParams<{ id?: string; vertical?: string }>();
  const id = idFromListingParam(params.id);
  const vertical = parseOrderVertical(params.vertical);
  const query = useBuyerOrder(id, vertical, focused);
  const { refetch } = query;
  const refresh = usePullToRefresh(() => refetch());
  useRefetchOnNotification('buyer', orderKeys.all());
  const order = query.data;
  const fallback = appRoutes.orders();

  if (!signedIn)
    return (
      <Screen header={<StackHeader title="Order" fallback={fallback} />}>
        <SignInPrompt role="buyer" icon="receipt-outline" title="Sign in to see this order" message="Your orders are kept in your account." />
      </Screen>
    );

  if (!order) {
    const missing = !id || (query.isError && isApiError(query.error) && (query.error.isNotFound || query.error.status === 403));
    return (
      <Screen header={<StackHeader title="Order" fallback={fallback} />}>
        {missing ? (
          <EmptyState icon="receipt-outline" title="Order not found" message="This order may belong to another account." actionLabel="Back to my orders" onAction={() => router.replace(href(fallback))} />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />
        ) : (
          <View style={s.loading}>
            <Skeleton height={120} radius={20} />
            <Skeleton height={280} radius={20} />
            <Skeleton height={120} radius={20} />
          </View>
        )}
      </Screen>
    );
  }

  const title = orderTitle(order);
  return (
    <Screen
      header={
        <StackHeader
          title={title}
          subtitle={vertical === 'furniture' ? 'Furniture order' : 'Order'}
          fallback={fallback}
          right={
            team.whatsappNumber ? (
              <IconButton icon="logo-whatsapp" accessibilityLabel="Ask StoneMarket on WhatsApp" variant="surface" onPress={() => team.openWhatsApp(`Assalam o alaikum, about my order for ${title}${order.listing?.refNumber ? ` (${order.listing.refNumber})` : ''} — `)} />
            ) : undefined
          }
        />
      }
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      contentStyle={s.content}
    >
      <OrderBody order={order} vertical={vertical} />
    </Screen>
  );
}

function OrderBody({ order, vertical }: { order: BuyerOrder; vertical: OrderVertical }) {
  const s = useStyles();
  const router = useRouter();
  const { config } = useMobileConfig();
  const status = orderStatusMeta(order.status);
  const subtitle = orderSubtitle(order);
  const timeline = historyTimeline(order.statusHistory);
  const proofUrl = safeProofUrl(order.dispatchProofUrl);
  const guaranteeUrl = config.urls.guarantee ?? webUrl('buyer', '/guarantee');
  const inquiryId = order.inquiryId;
  // The site's rule: a delivered / settled order of a buyer who has not reviewed yet (`GET /api/reviews/eligibility`).
  const eligibility = useReviewEligibility();

  return (
    <>
      <Card style={s.summary}>
        <View style={s.summaryTop}>
          <View style={s.flex}>
            <Text variant="subheading">{orderTitle(order)}</Text>
            {subtitle ? <Text color="muted">{subtitle}</Text> : null}
          </View>
          <Badge label={status.label} tone={status.tone} />
        </View>
        <View>
          <Text variant="caption">Agreed price</Text>
          <PriceText size="md" onRequest={order.agreedPriceAmount == null}>
            {agreedPriceLabel(order)}
          </PriceText>
        </View>
        <Text variant="caption">
          Ordered {formatDate(order.createdAt)} · updated {formatDateTime(order.updatedAt)}
        </Text>
      </Card>

      <SellerNote label={order.seller?.label} note="StoneMarket manages this order with the seller — payments, dispatch and delivery go through our team." />

      <Section title="Progress">
        <Card>
          <OrderSteps status={order.status} />
        </Card>
        {showsRefundNote(order.status) ? (
          <Text variant="caption">
            You can cancel for a full refund (minus transaction charges only) any time before we message you that work on your order has started.{' '}
            <Text variant="caption" color="brand" accessibilityRole="link" onPress={() => void openWeb(guaranteeUrl)}>
              How refunds work
            </Text>
          </Text>
        ) : null}
      </Section>

      <Section title="Payments">
        <Card padded={false}>
          {paymentLines(order).map((line, i) => (
            <View key={line.key}>
              {i > 0 ? <Divider /> : null}
              <View style={s.payment} accessible accessibilityLabel={`${line.label}: ${line.amount}, ${line.statusLabel}`}>
                <Text color="muted" style={s.flex}>
                  {line.label}
                </Text>
                <Text variant="bodyStrong">{line.amount}</Text>
                <Badge label={line.statusLabel} tone={line.received ? 'success' : 'warning'} />
              </View>
            </View>
          ))}
        </Card>
        <Text variant="caption">Pay only to StoneMarket — never directly to a seller.</Text>
      </Section>

      <Section title="Order details">
        <SpecTable
          rows={[
            ['Quantity', order.quantityDescription],
            ['Total', vertical === 'furniture' && typeof order.totalAmount === 'number' ? money(order.totalAmount) : null],
            ['Delivery to', order.deliveryAddress],
            ['Delivery notes', order.deliveryNotes],
            ['Dispatched', order.dispatchedAt ? formatDate(order.dispatchedAt) : null],
          ]}
        />
        {proofUrl ? <Button label="See dispatch proof" variant="secondary" iconRight="open-outline" onPress={() => void openWeb(proofUrl)} /> : null}
        {inquiryId ? <Button label="View conversation" variant="ghost" icon="chatbubbles-outline" onPress={() => router.push(href(appRoutes.inquiryThread(vertical, inquiryId)))} /> : null}
        {showReviewCta(order.status, eligibility.data?.eligible) ? (
          <Button label="Rate your experience" variant="secondary" icon="star" onPress={() => router.push(href(appRoutes.reviewWrite({ orderId: order.id, vertical })))} />
        ) : null}
        <OrderServiceCta orderId={order.id} vertical={vertical} orderStatus={order.status} />
      </Section>

      {timeline.length ? (
        <Section title="Order history">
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
    </>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  content: { gap: t.spacing.xl, paddingTop: t.spacing.sm },
  loading: { gap: t.spacing.md, paddingTop: t.spacing.lg },
  summary: { gap: t.spacing.md },
  summaryTop: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  payment: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  event: { flexDirection: 'row', gap: t.spacing.md },
  eventRail: { width: 12, alignItems: 'center', paddingTop: 6 },
  eventDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: t.colors.lineStrong },
  eventDotOn: { backgroundColor: t.colors.brand },
  eventLine: { flex: 1, width: 2, marginTop: 4, backgroundColor: t.colors.line },
  eventText: { flex: 1, gap: 1, paddingBottom: t.spacing.lg },
}));
