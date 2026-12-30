import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { errorMessage, isApiError } from '@/api';
import { useRefetchOnNotification } from '@/features/notifications';
import { href, openWeb } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Banner, Button, EmptyState, Screen, Text, usePullToRefresh } from '@/ui';

import { FormSkeleton, KeyValue, LineGate, QueryView, Section, StackHeader, Timeline, formatDate, formatDateTime, orderStatusMeta } from '../../kit';
import { sellerRoutes } from '../../routes';
import { sellerOrderKeys, useSellerOrder } from '../api';
import { MANAGED_NOTE, agreedPriceLabel, deliveryAddressText, historyEntries, money, nextStepNote, orderSubtitle, orderTitle, paymentLines, safeProofUrl } from '../model';
import type { OrderVertical, SellerOrder } from '../types';

/** /dashboard/orders/[id] — a stone order. */
export function StoneOrderDetailScreen() {
  return <OrderDetail vertical="stone" />;
}

/** /dashboard/orders/furniture/[id] */
export function FurnitureOrderDetailScreen() {
  return (
    <LineGate line="furniture">
      <OrderDetail vertical="furniture" />
    </LineGate>
  );
}

const idOf = (param: string | string[] | undefined): string | null => {
  const value = Array.isArray(param) ? param[0] : param;
  return value && /^[A-Za-z0-9_-]{1,80}$/.test(value) ? value : null;
};

/**
 * One order, read-only (the API gives a seller no order action): status, what
 * was agreed, payments, delivery (once the order is handed over) and the
 * status history. The buyer is only ever "Buyer (via StoneMarket)".
 */
function OrderDetail({ vertical }: { vertical: OrderVertical }) {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = idOf(params.id);
  const back = sellerRoutes.orders(vertical);
  const query = useSellerOrder(vertical, id, focused);
  const { refetch } = query;
  const refresh = usePullToRefresh(() => refetch());
  useRefetchOnNotification('seller', sellerOrderKeys.all);
  const order = query.data;

  const refused = !order && (!id || (isApiError(query.error) && (query.error.isNotFound || query.error.status === 403)));
  if (refused) {
    return (
      <Screen mode="fixed" header={<StackHeader title="Order" fallback={back} />}>
        <EmptyState
          icon="cube-outline"
          title="Order not found"
          message={query.error ? errorMessage(query.error) : 'This order may belong to another account.'}
          actionLabel="Back to orders"
          onAction={() => router.replace(href(back))}
        />
      </Screen>
    );
  }

  return (
    <Screen
      header={<StackHeader title={order ? orderTitle(order) : 'Order'} subtitle={vertical === 'furniture' ? 'Furniture order' : 'Order'} fallback={back} />}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      contentStyle={s.content}
    >
      <QueryView query={query} skeleton={<FormSkeleton />}>
        {(row) => <OrderBody order={row} vertical={vertical} />}
      </QueryView>
    </Screen>
  );
}

function OrderBody({ order, vertical }: { order: SellerOrder; vertical: OrderVertical }) {
  const s = useStyles();
  const router = useRouter();
  const status = orderStatusMeta(order.status);
  const subtitle = orderSubtitle(order);
  const history = historyEntries(order.statusHistory);
  const proofUrl = safeProofUrl(order.dispatchProofUrl);
  const inquiryId = order.inquiryId;
  const furniture = vertical === 'furniture';

  return (
    <>
      <Section>
        <View style={s.top}>
          <View style={s.flex}>
            <Text variant="subheading">{orderTitle(order)}</Text>
            {subtitle ? <Text color="muted">{subtitle}</Text> : null}
          </View>
          <Badge label={status.label} tone={status.tone} />
        </View>
        <Text color="muted">{nextStepNote(order.status)}</Text>
        <Text variant="caption">
          Created {formatDate(order.createdAt)} · updated {formatDateTime(order.updatedAt)}
        </Text>
      </Section>

      {order.stockWarning ? <Banner tone="warning" title="Check your stock" message={order.stockWarning} /> : null}

      <Section title="What was agreed">
        <KeyValue label="Buyer" value={order.buyer?.name ?? 'Buyer (via StoneMarket)'} />
        <KeyValue label={furniture ? 'Price per piece' : 'Agreed price'} value={agreedPriceLabel(order)} strong />
        <KeyValue label="Quantity" value={order.quantityDescription || '—'} />
        {furniture && typeof order.totalAmount === 'number' ? <KeyValue label="Total" value={money(order.totalAmount)} strong /> : null}
      </Section>

      <Section title="Payments" hint="Buyers pay StoneMarket; our team settles with you.">
        {paymentLines(order).map((line) => (
          <KeyValue key={line.key} label={line.label} value={line.text} />
        ))}
      </Section>

      <Section title="Delivery">
        <KeyValue label="Delivery address" value={deliveryAddressText(order)} />
        <KeyValue label="Delivery notes" value={order.deliveryNotes} />
        {order.dispatchedAt ? <KeyValue label="Dispatched" value={formatDate(order.dispatchedAt)} /> : null}
        {proofUrl ? <Button label="See dispatch proof" variant="secondary" iconRight="open-outline" onPress={() => void openWeb(proofUrl)} /> : null}
      </Section>

      <Section title="Order timeline">{history.length ? <Timeline entries={history} /> : <Text color="muted">No status updates yet.</Text>}</Section>

      {inquiryId ? <Button label="View conversation" variant="ghost" icon="chatbubbles-outline" onPress={() => router.push(href(sellerRoutes.inquiry(inquiryId, vertical)))} /> : null}

      <Banner tone="info" message={MANAGED_NOTE} />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, gap: 2 },
  content: { gap: t.spacing.xl, paddingTop: t.spacing.sm },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
}));
