import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { api } from '@/api';
import { TabHeader } from '@/features/common/TabHeader';
import { NotificationBell } from '@/features/notifications';
import { href } from '@/navigation/links';
import { firstNameOf } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Banner, Card, Divider, Icon, ListItem, Screen, Text, usePullToRefresh, type IconName } from '@/ui';

import { useSeller, useSellerLines } from '../hooks';
import { sellerInquiryKeys, useSellerInquiries } from '../inquiries/api';
import { inquiryApiBase } from '../inquiries/model';
import type { SellerInquiry } from '../inquiries/types';
import { Section, StatTile, formatCount } from '../kit';
import { lineMeta, type SellerLineKey } from '../lines';
import { useMyListings } from '../listings/api';
import { sellerOrderKeys, useSellerOrders } from '../orders/api';
import { orderApiBase } from '../orders/model';
import type { SellerOrder } from '../orders/types';
import { useMyReport } from '../reports/api';
import { changePercent, initialFilters } from '../reports/model';
import { sellerRoutes } from '../routes';
import { useListingStats } from '../stats';
import { LINE_ICONS, activeOrders, attentionItems, lineRoute, lineRowText, listingCounts, newLeads, ordersWithSeller, quickAdd, views30, type AttentionItem } from './dashboard.model';

const TONE_COLOR = { danger: 'danger', warning: 'warning', info: 'brand' } as const;
const TONE_TINT = { danger: 'dangerTint', warning: 'warningTint', info: 'brandTint' } as const;

/**
 * Seller Dashboard tab: who is signed in, the four numbers that matter (live
 * listings, views, new leads, orders), what needs attention, quick actions and
 * a row for every product line the seller holds. Only verified sellers reach
 * it — the dashboard layout holds everyone else on the onboarding wizard.
 */
export function SellerDashboardScreen() {
  const s = useStyles();
  const router = useRouter();
  const go = (path: string) => router.push(href(path));
  const { user, profile, verified, fresh, refetch: refetchSeller } = useSeller();
  const { lines, pending, has } = useSellerLines();
  const stone = has('stone');
  const furniture = has('furniture');

  // The default report (last 30 days, every line) — the same cache entry the Reports screen opens with.
  const [reportFilters] = useState(() => initialFilters(new Date()));
  const report = useMyReport(reportFilters, verified);
  const listings = useMyListings();
  const stoneStats = useListingStats('stone', verified && stone);
  const stoneInquiries = useSellerInquiries('stone', false);
  const stoneOrders = useSellerOrders('stone', false);
  // Furniture answers 404 while its flag is off, so these two only run for a seller who has it (same keys as the list screens).
  const furnitureInquiries = useQuery({
    queryKey: sellerInquiryKeys.list('furniture'),
    enabled: furniture,
    queryFn: async ({ signal }): Promise<SellerInquiry[]> => (await api.get<{ inquiries?: SellerInquiry[] }>(inquiryApiBase('furniture'), { auth: 'seller', signal })).inquiries ?? [],
  });
  const furnitureOrders = useQuery({
    queryKey: sellerOrderKeys.list('furniture'),
    enabled: furniture,
    queryFn: async ({ signal }): Promise<SellerOrder[]> => (await api.get<{ orders?: SellerOrder[] }>(orderApiBase('furniture'), { auth: 'seller', signal })).orders ?? [],
  });

  const refresh = usePullToRefresh(() =>
    Promise.all([
      refetchSeller(),
      report.refetch(),
      listings.refetch(),
      stoneInquiries.refetch(),
      stoneOrders.refetch(),
      stone ? stoneStats.refetch() : null,
      furniture ? furnitureInquiries.refetch() : null,
      furniture ? furnitureOrders.refetch() : null,
    ]),
  );

  const counts = listings.data ? listingCounts(listings.data) : null;
  const inquiries = [...(stoneInquiries.data ?? []), ...(furnitureInquiries.data ?? [])];
  const orders = [...(stoneOrders.data ?? []), ...(furnitureOrders.data ?? [])];
  const leads = newLeads(inquiries);
  const withYou = ordersWithSeller(orders);
  const kpis = report.data?.kpis;

  const live = kpis?.live?.value ?? counts?.live ?? null;
  const views = kpis?.views?.value ?? (stoneStats.data ? views30(stoneStats.data) : null);
  const leadsKnown = stoneInquiries.data !== undefined;
  const ordersKnown = stoneOrders.data !== undefined;
  const nothingLoaded = !report.data && !listings.data && (report.isError || listings.isError);

  // The stored profile snapshot carries no line terms — only trust "terms due" once `/api/auth/me` answered.
  const termsDue = fresh ? lines.filter((l) => !l.termsAccepted).map((l) => l.label) : [];
  const attention = attentionItems({
    listings: counts,
    newLeads: leads,
    ordersWithSeller: withYou,
    termsDue,
    pendingLines: pending.map((v) => lineMeta(v.toLowerCase() as SellerLineKey)?.label ?? v),
  });
  const add = quickAdd(lines);
  const settled = counts !== null && leadsKnown && ordersKnown;

  const name = firstNameOf(user?.name);
  const actions: { icon: IconName; label: string; route: string }[] = [
    ...(add ? [{ icon: 'add-circle-outline' as IconName, label: add.label, route: add.route }] : []),
    { icon: 'chatbubbles-outline', label: 'Inquiries', route: sellerRoutes.inquiries() },
    { icon: 'cube-outline', label: 'Orders', route: sellerRoutes.orders() },
    { icon: 'stats-chart-outline', label: 'Reports', route: sellerRoutes.reports },
  ];

  return (
    <Screen
      edges={['top']}
      padded={false}
      header={<TabHeader title={profile?.businessName || 'Dashboard'} subtitle={name ? `Hello, ${name}` : 'Seller dashboard'} right={<NotificationBell role="seller" />} />}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      contentStyle={s.content}
    >
      {verified ? (
        <View style={s.badges}>
          <Badge label="Verified seller" tone="brand" icon="shield-checkmark" />
          {profile?.city ? <Badge label={profile.city} tone="neutral" icon="location-outline" /> : null}
        </View>
      ) : (
        <Banner
          tone="info"
          title="Your seller profile is not verified yet"
          message="Finish your profile and StoneMarket will verify you — then your listings go live."
          actionLabel="Continue setup"
          onAction={() => go(sellerRoutes.onboarding())}
        />
      )}

      {nothingLoaded ? <Banner tone="warning" message="Could not load your figures. Pull down to try again." /> : null}

      <View style={s.tiles}>
        <StatTile label="Live listings" icon="pricetags-outline" value={live === null ? '—' : formatCount(live)} onPress={() => go(lines[0] ? lineRoute(lines[0].key) : sellerRoutes.listings)} />
        <StatTile label="Views · 30 days" icon="eye-outline" value={views === null ? '—' : formatCount(views)} change={changePercent(kpis?.views, true)} onPress={() => go(sellerRoutes.reports)} />
        <StatTile label="New leads" icon="chatbubbles-outline" value={leadsKnown ? formatCount(leads) : '—'} onPress={() => go(sellerRoutes.inquiries())} />
        <StatTile label={withYou > 0 ? 'Orders with you' : 'Active orders'} icon="cube-outline" value={ordersKnown ? formatCount(withYou > 0 ? withYou : activeOrders(orders)) : '—'} onPress={() => go(sellerRoutes.orders())} />
      </View>

      <Section title="Needs your attention" card={false}>
        {attention.length > 0 ? (
          <Card padded={false}>
            {attention.map((item, i) => (
              <View key={item.key}>
                {i > 0 ? <Divider inset={64} /> : null}
                <AttentionRow item={item} onPress={item.route ? () => go(item.route!) : undefined} />
              </View>
            ))}
          </Card>
        ) : settled ? (
          <Banner tone="success" title="You are all caught up" message="No rejected listings, no leads waiting and no orders to dispatch." />
        ) : (
          <Text color="muted">Checking your listings, leads and orders…</Text>
        )}
      </Section>

      <Section title="Quick actions" card={false}>
        <View style={s.actions}>
          {actions.map((action) => (
            <Pressable key={action.label} accessibilityRole="button" accessibilityLabel={action.label} onPress={() => go(action.route)} style={({ pressed }) => [s.action, pressed && s.pressed]}>
              <View style={s.actionIcon}>
                <Icon name={action.icon} size={22} color="brand" />
              </View>
              <Text variant="label" numberOfLines={1}>
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </Section>

      <Section title="Your product lines" card={false}>
        <Card padded={false}>
          {lines.map((line) => {
            const text = lineRowText(line);
            return (
              <View key={line.key}>
                <ListItem icon={LINE_ICONS[line.key]} title={text.title} subtitle={text.subtitle} onPress={() => go(lineRoute(line.key))} />
                <Divider inset={64} />
              </View>
            );
          })}
          <ListItem icon="layers-outline" title="Product lines" subtitle={pending.length ? 'A request is waiting for approval' : 'Sell something else too? Ask for another line'} onPress={() => go(sellerRoutes.accountLines)} />
        </Card>
      </Section>
    </Screen>
  );
}

function AttentionRow({ item, onPress }: { item: AttentionItem; onPress?: () => void }) {
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${item.title}. ${item.message}`}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [s.attention, pressed && s.pressed]}
    >
      <View style={[s.attentionIcon, s[TONE_TINT[item.tone]]]}>
        <Icon name={item.icon} size={20} color={TONE_COLOR[item.tone]} />
      </View>
      <View style={s.attentionTexts}>
        <Text variant="bodyStrong">{item.title}</Text>
        <Text variant="caption">{item.message}</Text>
      </View>
      {onPress ? <Icon name="chevron-forward" size={18} color="subtle" /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.xl, paddingBottom: t.spacing.huge },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm, marginTop: -t.spacing.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  action: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radii.card,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  actionIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.brandTint },
  pressed: { opacity: 0.8 },
  attention: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, padding: t.spacing.lg },
  attentionIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  attentionTexts: { flex: 1, gap: 2 },
  dangerTint: { backgroundColor: t.colors.dangerTint },
  warningTint: { backgroundColor: t.colors.warningTint },
  brandTint: { backgroundColor: t.colors.brandTint },
}));
