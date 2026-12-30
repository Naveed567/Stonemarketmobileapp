import { FlashList } from '@shopify/flash-list';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { TabHeader } from '@/features/common/TabHeader';
import { useRefetchOnNotification } from '@/features/notifications';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, EmptyState, Screen, SegmentedControl, usePullToRefresh } from '@/ui';

import { useSellerLines } from '../../hooks';
import { ItemCard, QueryView, TabChips, orderStatusMeta, timeAgo } from '../../kit';
import { sellerRoutes } from '../../routes';
import { sellerOrderKeys, useSellerOrders } from '../api';
import { ORDER_VERTICAL_LABELS, READ_ONLY_NOTE, agreedPriceLabel, inOrderTab, orderSubtitle, orderTabChips, orderTitle, orderVerticals, parseOrderVertical, type OrderTabKey } from '../model';
import type { OrderVertical } from '../types';

/**
 * The Orders tab (web: `/dashboard/orders?vertical=`). Deals the StoneMarket
 * team confirmed and manages — read-only for the seller. Stone always;
 * furniture while that line is open for the account.
 */
export function OrdersScreen() {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const { has } = useSellerLines();
  const params = useLocalSearchParams<{ vertical?: string }>();
  const allowed = orderVerticals(has('furniture'));
  // The link's `?vertical=` chooses the section until the seller taps the switch; a new link wins again.
  const [picked, setPicked] = useState<{ param: string | undefined; value: OrderVertical } | null>(null);
  const vertical = picked && picked.param === params.vertical && allowed.includes(picked.value) ? picked.value : parseOrderVertical(params.vertical, allowed);

  const query = useSellerOrders(vertical, focused);
  const { refetch } = query;
  const refresh = usePullToRefresh(() => refetch());
  useRefetchOnNotification('seller', sellerOrderKeys.all);
  const [tab, setTab] = useState<OrderTabKey>('all');

  return (
    <Screen mode="fixed" edges={['top']} header={<TabHeader title="Orders" subtitle="Deals confirmed and managed by the StoneMarket team." />}>
      {allowed.length > 1 ? (
        <SegmentedControl
          accessibilityLabel="Product line"
          segments={allowed.map((v) => ({ value: v, label: ORDER_VERTICAL_LABELS[v] }))}
          value={vertical}
          onChange={(value) => {
            setPicked({ param: params.vertical, value });
            setTab('all');
          }}
          style={s.switch}
        />
      ) : null}
      <QueryView query={query}>
        {(all) => {
          const chips = orderTabChips(all);
          const activeTab = chips.some((c) => c.key === tab) ? tab : 'all';
          const visible = all.filter((o) => inOrderTab(o.status, activeTab));
          return (
            <>
              {all.length > 0 ? <TabChips tabs={chips} value={activeTab} onChange={setTab} /> : null}
              <FlashList
                data={visible}
                keyExtractor={(row) => row.id}
                refreshing={refresh.refreshing}
                onRefresh={refresh.onRefresh}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={s.content}
                ListHeaderComponent={all.length > 0 ? <Banner tone="info" message={READ_ONLY_NOTE} style={s.banner} /> : null}
                ListEmptyComponent={
                  all.length === 0 ? (
                    <EmptyState icon="cube-outline" title="No orders yet" message="When an inquiry turns into a confirmed deal, the order appears here with its full pipeline status." />
                  ) : (
                    <EmptyState icon="file-tray-outline" title="Nothing in this tab" />
                  )
                }
                renderItem={({ item }) => (
                  <View style={s.row}>
                    <ItemCard
                      title={orderTitle(item)}
                      subtitle={orderSubtitle(item)}
                      price={agreedPriceLabel(item)}
                      placeholderIcon="cube-outline"
                      status={orderStatusMeta(item.status)}
                      note={[item.quantityDescription, `Updated ${timeAgo(item.updatedAt)}`].filter(Boolean).join(' · ')}
                      onPress={() => router.push(href(sellerRoutes.order(item.id, vertical)))}
                    />
                  </View>
                )}
              />
            </>
          );
        }}
      </QueryView>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  switch: { marginHorizontal: t.layout.screenPadding, marginBottom: t.spacing.sm },
  content: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.xxxl },
  banner: { marginHorizontal: t.layout.screenPadding, marginBottom: t.spacing.md },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
}));
