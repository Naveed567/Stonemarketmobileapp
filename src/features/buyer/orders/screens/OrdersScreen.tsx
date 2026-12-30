import { FlashList } from '@shopify/flash-list';
import { useIsFocused, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, View } from 'react-native';

import { StackHeader, formatStamp } from '@/features/buyer/kit';
import { SignInPrompt } from '@/features/common/ComingSoon';
import { useRefetchOnNotification } from '@/features/notifications';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Banner, EmptyState, ErrorState, Icon, Screen, Skeleton, Text, usePullToRefresh } from '@/ui';

import { orderKeys, useBuyerOrders } from '../api';
import { OrderProgressBar } from '../components/OrderProgress';
import { agreedPriceLabel, mergeOrders, orderRowLabel, orderStatusMeta, orderSubtitle, orderTitle } from '../model';
import type { OrderRow } from '../types';

const SKELETONS = [0, 1, 2];

/**
 * /orders — the buyer's orders, stone and furniture in one read-only list
 * (the StoneMarket team creates and moves them). Tap → the order with its
 * payments and status history.
 */
export function OrdersScreen() {
  const signedIn = useIsSignedIn('buyer');
  if (!signedIn) {
    return (
      <Screen header={<StackHeader title="My orders" fallback={appRoutes.inquiries} />}>
        <SignInPrompt role="buyer" icon="receipt-outline" title="Sign in to follow your orders" message="Orders the StoneMarket team creates from your inquiries are kept in your account." />
      </Screen>
    );
  }
  return <OrderList />;
}

function OrderList() {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const { stone, furniture, furnitureOn } = useBuyerOrders(focused);
  const refetchStone = stone.refetch;
  const refetchFurniture = furniture.refetch;
  const refetchAll = useCallback(() => Promise.all([refetchStone(), furnitureOn ? refetchFurniture() : null]), [refetchStone, refetchFurniture, furnitureOn]);
  const refresh = usePullToRefresh(refetchAll);
  useRefetchOnNotification('buyer', orderKeys.all());

  const rows = mergeOrders(stone.data, furnitureOn ? furniture.data : null);
  const open = useCallback((row: OrderRow) => router.push(href(appRoutes.order(row.order.id, row.vertical))), [router]);
  // Stone is the list; furniture is an extra that must not hide it when it fails.
  const failed = stone.isError && !stone.data;
  const furnitureFailed = furnitureOn && furniture.isError && !furniture.data;

  const empty =
    stone.isPending && !rows.length ? (
      <View style={s.skeletons}>
        {SKELETONS.map((i) => (
          <Skeleton key={i} height={132} radius={20} />
        ))}
      </View>
    ) : failed ? (
      <ErrorState error={stone.error} title="Could not load your orders" onRetry={() => void refetchAll()} retrying={stone.isRefetching} />
    ) : (
      <EmptyState
        icon="receipt-outline"
        title="No orders yet"
        message="When our team converts one of your inquiries into an order, you can track it here from advance to delivery."
        actionLabel="See your inquiries"
        onAction={() => router.replace(href(appRoutes.inquiries))}
      />
    );

  return (
    <Screen mode="fixed" edges={['top']} header={<StackHeader title="My orders" fallback={appRoutes.inquiries} />}>
      <FlashList
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={({ item }) => (
          <View style={s.cell}>
            <OrderCard row={item} onPress={open} />
          </View>
        )}
        ListHeaderComponent={
          <View style={s.head}>
            <View style={s.managed}>
              <Icon name="shield-checkmark" size={15} color="brand" />
              <Text variant="caption" style={s.flex}>
                Every order is managed by the StoneMarket team — no direct payments to sellers.
              </Text>
            </View>
            {(failed && rows.length > 0) || furnitureFailed ? (
              <Banner tone="warning" message={`Could not load your ${failed ? 'stone' : 'furniture'} orders — the list may be incomplete.`} actionLabel="Try again" onAction={() => void refetchAll()} />
            ) : null}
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

function OrderCard({ row, onPress }: { row: OrderRow; onPress: (row: OrderRow) => void }) {
  const s = useStyles();
  const { order } = row;
  const status = orderStatusMeta(order.status);
  const subtitle = orderSubtitle(order);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={orderRowLabel(row)} accessibilityHint="Opens the order" onPress={() => onPress(row)} style={({ pressed }) => [s.card, pressed && s.pressed]}>
      <View style={s.cardTop}>
        <View style={s.flex}>
          {row.vertical === 'furniture' ? <Text variant="overline">Furniture</Text> : null}
          <Text variant="bodyStrong" numberOfLines={1}>
            {orderTitle(order)}
          </Text>
          {subtitle ? (
            <Text variant="caption" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>
      <OrderProgressBar status={order.status} />
      <View style={s.cardBottom}>
        <Text variant="bodyStrong" color="brand" numberOfLines={1} style={s.flex}>
          {agreedPriceLabel(order)}
        </Text>
        <Text variant="caption" color="subtle">
          Updated {formatStamp(order.updatedAt)}
        </Text>
        <Icon name="chevron-forward" size={16} color="subtle" />
      </View>
      {order.seller?.label ? (
        <View style={s.sellerLine}>
          <Icon name="location-outline" size={13} color="muted" />
          <Text variant="caption" numberOfLines={1} style={s.flex}>
            {order.seller.label}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  content: { paddingBottom: t.spacing.xxxl },
  head: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md, gap: t.spacing.md },
  managed: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs + 2 },
  cell: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
  skeletons: { gap: t.spacing.md, paddingHorizontal: t.layout.screenPadding },
  card: { gap: t.spacing.md, padding: t.spacing.lg, borderRadius: t.radii.card, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface },
  pressed: { opacity: 0.88 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  sellerLine: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs, marginTop: -t.spacing.xs },
}));
