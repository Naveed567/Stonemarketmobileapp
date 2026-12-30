import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import { errorMessage } from '@/api';
import { TabHeader } from '@/features/common/TabHeader';
import { formatListingPrice, productLabel } from '@/features/listings/format';
import { mediaIsSettling } from '@/features/media';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Chip, EmptyState, IconButton, Input, Screen, Text, showToast, usePullToRefresh, type IconName } from '@/ui';
import { publicListingPath } from '@shared/listing-schema';

import { useSellerLines } from '../../hooks';
import {
  ActionSheet,
  ItemCard,
  LISTING_TABS,
  QueryView,
  TabChips,
  countByListingTab,
  inListingTab,
  listingStatusMeta,
  matchesSearch,
  sharePublicLink,
  timeAgo,
  type ListingTabKey,
  type SheetAction,
} from '../../kit';
import type { SellerLineKey } from '../../lines';
import { sellerRoutes } from '../../routes';
import { cardStats, useListingStats } from '../../stats';
import { useListingAction, useMyListings } from '../api';
import { actionsFor, failedVideoReason } from '../model';
import type { ListingOp, SellerListingRow } from '../types';

/** Wording of the web list (`dashboard/page.tsx`): the question asked before each change, and the toast after it. */
const CONFIRM: Partial<Record<ListingOp, { title: string; message: string; action: string; destructive?: boolean }>> = {
  sold: { title: 'Mark as sold?', message: 'Mark this listing as sold? It will no longer be shown to buyers.', action: 'Mark sold' },
  archive: { title: 'Archive this listing?', message: 'Archive this listing? It will be hidden from buyers.', action: 'Archive', destructive: true },
  unarchive: { title: 'Restore this listing?', message: 'Restore this listing? It comes back as a draft — submit it for review to go live again.', action: 'Restore' },
  delete: { title: 'Delete this listing?', message: 'Permanently delete this listing and its video/photos? This cannot be undone.', action: 'Delete', destructive: true },
};
const DONE: Record<ListingOp, string> = {
  submit: 'Submitted for review. We usually approve within a day.',
  sold: 'Marked as sold. Congratulations!',
  archive: 'Listing archived.',
  unarchive: 'Restored as a draft — submit it for review when ready.',
  delete: 'Listing deleted.',
};

/** The seller's other product lines, reached from here (each one only while it is on the account and switched on). */
const OTHER_LINES: readonly { key: Exclude<SellerLineKey, 'stone'>; icon: IconName; path: string }[] = [
  { key: 'furniture', icon: 'cube-outline', path: sellerRoutes.section('furniture') },
  { key: 'machinery', icon: 'construct-outline', path: sellerRoutes.section('machinery') },
  { key: 'blocks', icon: 'layers-outline', path: sellerRoutes.section('blocks') },
  { key: 'supplies', icon: 'basket-outline', path: sellerRoutes.section('supplies') },
  { key: 'services', icon: 'hammer-outline', path: sellerRoutes.services },
];

/** The Listings tab — the seller's stone listings (web: `/dashboard`, `GET /api/listings/mine`) and the way into the other lines. */
export function ListingsScreen() {
  const s = useStyles();
  const router = useRouter();
  const { lines, has } = useSellerLines();
  const stone = has('stone');
  const query = useMyListings();
  const rows = query.data ?? [];
  const stats = useListingStats('stone', rows.some((r) => r.status === 'active'));
  const refresh = usePullToRefresh(() => Promise.all([query.refetch(), stats.refetch()]));
  const action = useListingAction();
  const [tab, setTab] = useState<ListingTabKey>('all');
  const [search, setSearch] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);

  const counts = countByListingTab(rows);
  const visible = rows.filter((r) => inListingTab(r.status, tab) && matchesSearch(search, r.title, r.refNumber, r.stoneName, r.city, r.brand, productLabel(r)));
  const menuRow = rows.find((r) => r.id === menuId) ?? null;
  const otherLines = OTHER_LINES.filter((l) => has(l.key)).map((l) => ({ ...l, label: lines.find((x) => x.key === l.key)?.label ?? l.key }));

  const addNew = () => router.push(href(sellerRoutes.listingNew));
  const edit = (row: SellerListingRow) => router.push(href(sellerRoutes.listingEdit(row.id)));

  const run = (row: SellerListingRow, op: ListingOp) => {
    const go = () =>
      action.mutate(
        { id: row.id, op },
        {
          onSuccess: () => {
            haptic('success');
            showToast({ kind: 'success', message: DONE[op] });
          },
          // The API's own words: "Add at least one video before submitting for review", "This listing has inquiries or orders and can't be deleted — archive it instead" …
          onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Could not update.') }),
        },
      );
    const ask = CONFIRM[op];
    if (!ask) return go();
    Alert.alert(ask.title, ask.message, [
      { text: 'Cancel', style: 'cancel' },
      { text: ask.action, style: ask.destructive ? 'destructive' : 'default', onPress: go },
    ]);
  };

  const actionsOf = (row: SellerListingRow): SheetAction[] => {
    const ops = actionsFor(row.status);
    const list: SheetAction[] = [{ key: 'edit', label: 'Edit', icon: 'create-outline', onPress: () => edit(row) }];
    if (ops.includes('submit')) list.push({ key: 'submit', label: 'Submit for review', icon: 'send-outline', onPress: () => run(row, 'submit') });
    if (row.status === 'active')
      list.push({ key: 'share', label: 'Share link', subtitle: 'The public page of this listing', icon: 'share-social-outline', onPress: () => void sharePublicLink(publicListingPath(row), row.title) });
    if (ops.includes('sold')) list.push({ key: 'sold', label: 'Mark sold', icon: 'checkmark-circle-outline', onPress: () => run(row, 'sold') });
    if (ops.includes('archive')) list.push({ key: 'archive', label: 'Archive', subtitle: 'Hide it from buyers', icon: 'archive-outline', onPress: () => run(row, 'archive') });
    if (ops.includes('unarchive')) list.push({ key: 'unarchive', label: 'Restore', subtitle: 'Comes back as a draft', icon: 'refresh-outline', onPress: () => run(row, 'unarchive') });
    if (ops.includes('delete')) list.push({ key: 'delete', label: 'Delete', icon: 'trash-outline', tone: 'danger', onPress: () => run(row, 'delete') });
    return list;
  };

  const noteOf = (row: SellerListingRow): { text: string; tone: 'muted' | 'danger' | 'warning' } => {
    if (row.status === 'rejected' && row.rejectionReason) return { text: `Reason: ${row.rejectionReason}`, tone: 'danger' };
    const failed = failedVideoReason(row.media);
    if (failed) return { text: failed, tone: 'danger' };
    if (mediaIsSettling(row.media)) return { text: 'Video is uploading or processing…', tone: 'warning' };
    if ((row.status === 'draft' || row.status === 'rejected') && !row.media.some((m) => m.type === 'video')) return { text: 'Add a video to submit it for review.', tone: 'warning' };
    return { text: `Updated ${timeAgo(row.updatedAt)}`, tone: 'muted' };
  };

  const linesRow =
    otherLines.length > 0 ? (
      <View style={s.lines}>
        <Text variant="caption" style={s.linesLabel}>
          Your other lines
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.linesChips} keyboardShouldPersistTaps="handled">
          {otherLines.map((l) => (
            <Chip key={l.key} label={l.label} icon={l.icon} onPress={() => router.push(href(l.path))} />
          ))}
        </ScrollView>
      </View>
    ) : null;

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={
        <TabHeader
          title="Listings"
          subtitle={rows.length > 0 ? `${counts.active} live · ${rows.length} in all` : undefined}
          right={stone ? <IconButton icon="add" accessibilityLabel="Add listing" variant="tinted" onPress={addNew} /> : undefined}
        />
      }
    >
      <QueryView query={query}>
        {(all) => (
          <>
            {all.length > 0 ? (
              <View>
                <TabChips tabs={LISTING_TABS.map((t) => ({ key: t.key, label: t.label, count: counts[t.key] }))} value={tab} onChange={setTab} />
                <View style={s.search}>
                  <Input placeholder="Search by title, stone, city or SM number" icon="search-outline" value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" accessibilityLabel="Search your listings" />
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
              ListHeaderComponent={linesRow}
              ListEmptyComponent={
                all.length > 0 ? (
                  <EmptyState icon="search-outline" title={search.trim() ? 'No listing matches your search' : 'Nothing in this tab'} />
                ) : stone ? (
                  <EmptyState
                    icon="pricetags-outline"
                    title="No listings yet"
                    message="Add your first stone listing: choose the product, set the price, then film the stone. Buyers ask through StoneMarket."
                    actionLabel="Add listing"
                    onAction={addNew}
                  />
                ) : (
                  <EmptyState
                    icon="pricetags-outline"
                    title="Stone listings are not on your account"
                    message={otherLines.length > 0 ? 'Open one of your lines above to manage what you sell.' : 'Ask for a product line from your account. StoneMarket approves each line separately.'}
                    actionLabel="Product lines"
                    onAction={() => router.push(href(sellerRoutes.accountLines))}
                  />
                )
              }
              renderItem={({ item }) => {
                const note = noteOf(item);
                return (
                  <View style={s.row}>
                    <ItemCard
                      title={item.title}
                      subtitle={[productLabel(item), item.stoneName, item.city, item.refNumber].filter(Boolean).join(' · ')}
                      price={formatListingPrice(item)}
                      coverUrl={item.coverUrl}
                      placeholderIcon="videocam-outline"
                      status={listingStatusMeta(item.status)}
                      note={note.text}
                      noteTone={note.tone}
                      stats={item.status === 'active' ? cardStats(stats.data, item.id) : null}
                      onPress={() => edit(item)}
                      onMenu={() => setMenuId(item.id)}
                    />
                  </View>
                );
              }}
            />
          </>
        )}
      </QueryView>
      <ActionSheet
        visible={!!menuRow}
        title={menuRow?.title}
        description={menuRow ? [menuRow.refNumber, listingStatusMeta(menuRow.status).label].filter(Boolean).join(' · ') : undefined}
        actions={menuRow ? actionsOf(menuRow) : []}
        onClose={() => setMenuId(null)}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  search: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.sm },
  content: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.xxxl },
  lines: { gap: t.spacing.xs, paddingBottom: t.spacing.md },
  linesLabel: { paddingHorizontal: t.layout.screenPadding },
  linesChips: { gap: t.spacing.sm, paddingHorizontal: t.layout.screenPadding },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
}));
