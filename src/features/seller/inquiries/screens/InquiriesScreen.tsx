import { FlashList } from '@shopify/flash-list';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { TabHeader } from '@/features/common/TabHeader';
import { useRefetchOnNotification } from '@/features/notifications';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Card, Divider, EmptyState, Input, ListItem, Screen, SegmentedControl, usePullToRefresh } from '@/ui';

import { useSellerLines } from '../../hooks';
import { ItemCard, QueryView, TabChips, inquiryStatusMeta, matchesSearch, timeAgo } from '../../kit';
import { sellerRoutes } from '../../routes';
import { sellerInquiryKeys, useSellerInquiries } from '../api';
import {
  VERTICAL_LABELS,
  inInquiryTab,
  inquiryPriceLabel,
  inquirySearchFields,
  inquirySubtitle,
  inquiryTabChips,
  inquiryTitle,
  inquiryVerticals,
  latestLine,
  parseInquiryVertical,
  type InquiryTabKey,
} from '../model';
import type { InquiryVertical } from '../types';

const EMPTY_ICON = { stone: 'chatbubbles-outline', furniture: 'chatbubbles-outline', supplies: 'chatbubbles-outline' } as const;
const PLACEHOLDER_ICON = { stone: 'image-outline', furniture: 'cube-outline', supplies: 'construct-outline' } as const;

/**
 * The Inquiries tab (web: `/dashboard/inquiries?vertical=`). Only threads the
 * StoneMarket team has forwarded to this seller — the buyer is always
 * "Buyer (via StoneMarket)". Stone always; furniture / supplies when that line
 * is open for the account. Machinery and block lots have no threads — their
 * rows link to the counts screens.
 */
export function InquiriesScreen() {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const { has } = useSellerLines();
  const params = useLocalSearchParams<{ vertical?: string }>();
  const allowed = inquiryVerticals((line) => has(line));
  // The link's `?vertical=` chooses the section until the seller taps the switch; a new link wins again.
  const [picked, setPicked] = useState<{ param: string | undefined; value: InquiryVertical } | null>(null);
  const fromLink = parseInquiryVertical(params.vertical, allowed);
  const vertical = picked && picked.param === params.vertical && allowed.includes(picked.value) ? picked.value : fromLink;

  const query = useSellerInquiries(vertical, focused);
  const { refetch } = query;
  const refresh = usePullToRefresh(() => refetch());
  useRefetchOnNotification('seller', sellerInquiryKeys.all);

  const [tab, setTab] = useState<InquiryTabKey>('all');
  const [search, setSearch] = useState('');
  const showMachinery = has('machinery');
  const showBlocks = has('blocks');

  const otherLines =
    showMachinery || showBlocks ? (
      <Card padded={false} style={s.links}>
        {showMachinery ? (
          <ListItem title="Machinery inquiries" subtitle="Handled by StoneMarket — see the counts" icon="construct-outline" onPress={() => router.push(href(sellerRoutes.machineryInquiries))} />
        ) : null}
        {showMachinery && showBlocks ? <Divider /> : null}
        {showBlocks ? <ListItem title="Block quote requests" subtitle="Handled by StoneMarket — see the counts" icon="layers-outline" onPress={() => router.push(href(sellerRoutes.blockInquiries))} /> : null}
      </Card>
    ) : null;

  return (
    <Screen mode="fixed" edges={['top']} header={<TabHeader title="Inquiries" subtitle="Serious buyer leads, screened and forwarded by the StoneMarket team." />}>
      {allowed.length > 1 ? (
        <SegmentedControl
          accessibilityLabel="Product line"
          segments={allowed.map((v) => ({ value: v, label: VERTICAL_LABELS[v] }))}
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
          const chips = inquiryTabChips(vertical, all);
          const activeTab = chips.some((c) => c.key === tab) ? tab : 'all';
          const visible = all.filter((r) => inInquiryTab(vertical, r.status, activeTab) && matchesSearch(search, ...inquirySearchFields(r)));
          return (
            <>
              {all.length > 0 ? (
                <View>
                  <TabChips tabs={chips} value={activeTab} onChange={setTab} />
                  <View style={s.search}>
                    <Input placeholder="Search by listing, city or Q number" icon="search-outline" value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" accessibilityLabel="Search your inquiries" />
                  </View>
                </View>
              ) : null}
              <FlashList
                data={visible}
                keyExtractor={(row) => row.id}
                refreshing={refresh.refreshing}
                onRefresh={refresh.onRefresh}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={s.content}
                ListEmptyComponent={
                  all.length === 0 ? (
                    <EmptyState
                      icon={EMPTY_ICON[vertical]}
                      title="No inquiries yet"
                      message={`When a buyer asks about your ${vertical === 'supplies' ? 'products' : vertical === 'furniture' ? 'pieces' : 'stone'}, our team screens the inquiry and forwards serious leads here. Keep your listings active with good videos to get more inquiries.`}
                    />
                  ) : (
                    <EmptyState icon="search-outline" title={search.trim() ? 'No inquiry matches your search' : 'Nothing in this tab'} />
                  )
                }
                ListFooterComponent={otherLines}
                renderItem={({ item }) => (
                  <View style={s.row}>
                    <ItemCard
                      title={inquiryTitle(item)}
                      subtitle={[inquirySubtitle(item), timeAgo(item.updatedAt)].filter(Boolean).join(' · ')}
                      price={inquiryPriceLabel(vertical, item.listing)}
                      coverUrl={item.listing?.coverUrl}
                      placeholderIcon={PLACEHOLDER_ICON[vertical]}
                      status={inquiryStatusMeta(item.status)}
                      note={latestLine(item)}
                      onPress={() => router.push(href(sellerRoutes.inquiry(item.id, vertical)))}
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
  search: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.sm },
  content: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.xxxl },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
  links: { marginHorizontal: t.layout.screenPadding, marginTop: t.spacing.md },
}));
