import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, EmptyState, IconButton, Input, Screen, showToast, usePullToRefresh } from '@/ui';

import {
  ActionSheet,
  ItemCard,
  LISTING_TABS,
  LineGate,
  ListSkeleton,
  QueryView,
  StackHeader,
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
import { sellerRoutes } from '../../routes';
import { cardStats, useListingStats } from '../../stats';
import { useMySupplies, useSupplyAction } from '../api';
import { actionsFor, failedVideoReason, priceText, publicPathOf, rowSubtitle, stockLine } from '../model';
import type { SupplyOp, SupplyRow } from '../types';

/** The web list's questions (`window.confirm`); submit asks nothing. */
const CONFIRM: Partial<Record<SupplyOp, { title: string; message: string; action: string; destructive?: boolean }>> = {
  archive: { title: 'Archive this listing?', message: 'It will be hidden from buyers.', action: 'Archive' },
  unarchive: { title: 'Restore this listing?', message: 'It comes back as a draft — submit it for review to go live again.', action: 'Restore' },
  delete: { title: 'Delete this draft?', message: 'Permanently delete this draft and its media? This cannot be undone.', action: 'Delete', destructive: true },
};
const DONE: Record<SupplyOp, string> = {
  submit: 'Submitted for review.',
  archive: 'Archived.',
  unarchive: 'Restored as a draft.',
  delete: 'Listing deleted.',
};

const noteOf = (row: SupplyRow): { text: string; tone: 'muted' | 'danger' | 'warning' } => {
  if (row.status === 'rejected' && row.rejectionReason) return { text: `Reason: ${row.rejectionReason}`, tone: 'danger' };
  const failed = failedVideoReason(row);
  if (failed) return { text: failed, tone: 'danger' };
  return { text: [stockLine(row), `Updated ${timeAgo(row.updatedAt)}`].filter(Boolean).join(' · '), tone: 'muted' };
};

function SuppliesList() {
  const s = useStyles();
  const router = useRouter();
  const query = useMySupplies();
  const rows = query.data;
  const stats = useListingStats('supplies', !!rows?.some((r) => r.status === 'active'));
  const refresh = usePullToRefresh(() => Promise.all([query.refetch(), stats.refetch()]));
  const action = useSupplyAction();

  const [tab, setTab] = useState<ListingTabKey>('all');
  const [search, setSearch] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);
  const menuRow = rows?.find((r) => r.id === menuId) ?? null;

  const openForm = (id?: string) => router.push(href(sellerRoutes.sectionForm('supplies', id)));

  const run = (row: SupplyRow, op: SupplyOp) => {
    const go = () =>
      action.mutate(
        { id: row.id, op },
        {
          onSuccess: () => {
            haptic('success');
            showToast({ kind: 'success', message: DONE[op] });
          },
          // The API's own words: "Add at least one photo before submitting", "Buyers have asked about this listing — archive it instead of deleting" …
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

  const actionsOf = (row: SupplyRow): SheetAction[] => {
    const ops = actionsFor(row.status);
    const list: SheetAction[] = [{ key: 'edit', label: 'Edit', icon: 'create-outline', onPress: () => openForm(row.id) }];
    if (ops.includes('submit')) list.push({ key: 'submit', label: 'Submit for review', icon: 'send-outline', onPress: () => run(row, 'submit') });
    if (row.status === 'active')
      list.push({ key: 'share', label: 'Share link', subtitle: 'The public page on stonemarket.pk', icon: 'share-social-outline', onPress: () => void sharePublicLink(publicPathOf(row), row.title) });
    if (ops.includes('archive')) list.push({ key: 'archive', label: 'Archive', subtitle: 'Hide it from buyers', icon: 'archive-outline', onPress: () => run(row, 'archive') });
    if (ops.includes('unarchive')) list.push({ key: 'unarchive', label: 'Restore', subtitle: 'Comes back as a draft', icon: 'refresh-outline', onPress: () => run(row, 'unarchive') });
    if (ops.includes('delete')) list.push({ key: 'delete', label: 'Delete', icon: 'trash-outline', tone: 'danger', onPress: () => run(row, 'delete') });
    return list;
  };

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={<StackHeader title="Supplies" subtitle="Buyers ask through StoneMarket" right={<IconButton icon="add" accessibilityLabel="New supply listing" onPress={() => openForm()} />} />}
    >
      <QueryView query={query} skeleton={<ListSkeleton />}>
        {(all) => {
          const counts = countByListingTab(all);
          const visible = all.filter((r) => inListingTab(r.status, tab) && matchesSearch(search, r.title, r.refNumber, r.brand, r.model, r.city, rowSubtitle(r)));
          const forwarded = all.reduce((n, r) => n + (r.forwardedInquiryCount ?? 0), 0);
          return (
            <FlashList
              data={visible}
              keyExtractor={(r) => r.id}
              refreshing={refresh.refreshing}
              onRefresh={refresh.onRefresh}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={s.content}
              ListHeaderComponent={
                all.length ? (
                  <View style={s.head}>
                    <TabChips tabs={LISTING_TABS.map((t) => ({ key: t.key, label: t.label, count: counts[t.key] }))} value={tab} onChange={setTab} />
                    <View style={s.padded}>
                      <Input placeholder="Search your supplies" icon="search-outline" value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" accessibilityLabel="Search your supplies" />
                      {forwarded > 0 ? (
                        <Banner
                          tone="success"
                          icon="chatbubbles-outline"
                          message={`${forwarded} ${forwarded === 1 ? 'inquiry' : 'inquiries'} forwarded to you.`}
                          actionLabel="Open inquiries"
                          onAction={() => router.push(href(sellerRoutes.inquiries('supplies')))}
                        />
                      ) : null}
                    </View>
                  </View>
                ) : null
              }
              ListEmptyComponent={
                all.length ? (
                  <EmptyState icon="search-outline" title="Nothing here" message={search.trim() ? 'No listing matches your search in this tab.' : 'Nothing in this tab.'} />
                ) : (
                  <EmptyState
                    icon="bag-handle-outline"
                    title="No supplies listed yet"
                    message="Consumables, tools, chemicals and accessories — list a product with at least one photo. Buyers ask through StoneMarket."
                    actionLabel="List your first product"
                    onAction={() => openForm()}
                  />
                )
              }
              renderItem={({ item: row }) => {
                const note = noteOf(row);
                return (
                  <View style={s.row}>
                    <ItemCard
                      title={row.title}
                      subtitle={rowSubtitle(row)}
                      price={priceText(row)}
                      coverUrl={row.coverUrl}
                      placeholderIcon="bag-handle-outline"
                      status={listingStatusMeta(row.status)}
                      note={note.text}
                      noteTone={note.tone}
                      stats={row.status === 'active' ? cardStats(stats.data, row.id) : null}
                      onPress={() => openForm(row.id)}
                      onMenu={() => setMenuId(row.id)}
                    />
                  </View>
                );
              }}
            />
          );
        }}
      </QueryView>
      <ActionSheet visible={!!menuRow} title={menuRow?.title} description={menuRow?.refNumber ?? undefined} actions={menuRow ? actionsOf(menuRow) : []} onClose={() => setMenuId(null)} />
    </Screen>
  );
}

/** Supplies — the seller's own consumables / tools / chemicals listings (web: `/dashboard/supplies`). Leads only. */
export function SuppliesListScreen() {
  return (
    <LineGate line="supplies">
      <SuppliesList />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingBottom: t.spacing.xxxl },
  head: { gap: t.spacing.xs, paddingBottom: t.spacing.sm },
  padded: { gap: t.spacing.md, paddingHorizontal: t.layout.screenPadding },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
}));
