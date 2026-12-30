import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, EmptyState, IconButton, Input, Screen, showToast, usePullToRefresh } from '@/ui';
import { FURNITURE_CATEGORY_SINGULAR, furnitureAvailability, furniturePriceLabel, publicFurniturePath } from '@shared/furniture-schema';

import {
  ActionSheet,
  ItemCard,
  LISTING_TABS,
  LineGate,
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
import { useFurnitureAction, useFurnitureList } from '../api';
import { actionsFor, failedVideoReason } from '../model';
import type { FurnitureListRow, FurnitureOp } from '../types';

/** Wording of the web list (`dashboard/furniture/page.tsx`): the question asked before each change, and the toast after it. */
const CONFIRM: Partial<Record<FurnitureOp, { title: string; message: string; action: string; destructive?: boolean }>> = {
  sold: { title: 'Mark as sold?', message: 'Mark this piece as sold? Buyers will no longer see it.', action: 'Mark sold' },
  archive: { title: 'Archive this piece?', message: 'Archive this piece? It will be hidden from buyers.', action: 'Archive' },
  unarchive: { title: 'Restore this piece?', message: 'Restore this piece? It comes back as a draft — submit it for review to go live again.', action: 'Restore' },
  delete: { title: 'Delete this piece?', message: 'Permanently delete this piece and its media? This cannot be undone.', action: 'Delete', destructive: true },
};
const DONE: Record<FurnitureOp, string> = {
  submit: 'Submitted for review.',
  sold: 'Marked as sold.',
  archive: 'Archived.',
  unarchive: 'Restored as a draft.',
  delete: 'Piece deleted.',
};

/** Furniture & decor — the seller's own pieces (web: `/dashboard/furniture`). Every verified seller has it while the flag is on. */
export function FurnitureListScreen() {
  return (
    <LineGate line="furniture">
      <FurnitureList />
    </LineGate>
  );
}

function FurnitureList() {
  const s = useStyles();
  const router = useRouter();
  const query = useFurnitureList();
  const rows = query.data ?? [];
  const stats = useListingStats('furniture', rows.some((r) => r.status === 'active'));
  const refresh = usePullToRefresh(() => Promise.all([query.refetch(), stats.refetch()]));
  const action = useFurnitureAction();
  const [tab, setTab] = useState<ListingTabKey>('all');
  const [search, setSearch] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);

  const counts = countByListingTab(rows);
  const visible = rows.filter((r) => inListingTab(r.status, tab) && matchesSearch(search, r.title, r.refNumber, r.stoneUsed, r.city, FURNITURE_CATEGORY_SINGULAR[r.category]));
  const menuRow = rows.find((r) => r.id === menuId) ?? null;
  const openInquiries = rows.reduce((n, r) => n + (r.openInquiryCount ?? 0), 0);

  const addNew = () => router.push(href(sellerRoutes.sectionForm('furniture')));
  const edit = (row: FurnitureListRow) => router.push(href(sellerRoutes.sectionForm('furniture', row.id)));

  const run = (row: FurnitureListRow, op: FurnitureOp) => {
    const go = () =>
      action.mutate(
        { id: row.id, op },
        {
          onSuccess: () => {
            haptic('success');
            showToast({ kind: 'success', message: DONE[op] });
          },
          // The API's own words: "Add a video of the piece before submitting", "This piece has orders — archive it instead of deleting" …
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

  const actionsOf = (row: FurnitureListRow): SheetAction[] => {
    const ops = actionsFor(row.status);
    const list: SheetAction[] = [{ key: 'edit', label: 'Edit', icon: 'create-outline', onPress: () => edit(row) }];
    if (ops.includes('submit')) list.push({ key: 'submit', label: 'Submit for review', icon: 'send-outline', onPress: () => run(row, 'submit') });
    if (row.status === 'active')
      list.push({ key: 'share', label: 'Share link', subtitle: 'The public page of this piece', icon: 'share-social-outline', onPress: () => void sharePublicLink(publicFurniturePath(row), row.title) });
    if (ops.includes('sold')) list.push({ key: 'sold', label: 'Mark sold', icon: 'checkmark-circle-outline', onPress: () => run(row, 'sold') });
    if (ops.includes('archive')) list.push({ key: 'archive', label: 'Archive', subtitle: 'Hide it from buyers', icon: 'archive-outline', onPress: () => run(row, 'archive') });
    if (ops.includes('unarchive')) list.push({ key: 'unarchive', label: 'Restore', subtitle: 'Comes back as a draft', icon: 'refresh-outline', onPress: () => run(row, 'unarchive') });
    if (ops.includes('delete')) list.push({ key: 'delete', label: 'Delete', icon: 'trash-outline', tone: 'danger', onPress: () => run(row, 'delete') });
    return list;
  };

  const noteOf = (row: FurnitureListRow): { text: string; tone: 'muted' | 'danger' } => {
    if (row.status === 'rejected' && row.rejectionReason) return { text: `Reason: ${row.rejectionReason}`, tone: 'danger' };
    const failed = failedVideoReason(row.media);
    if (failed) return { text: failed, tone: 'danger' };
    return { text: `${furnitureAvailability(row)} · Updated ${timeAgo(row.updatedAt)}`, tone: 'muted' };
  };

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={<StackHeader title="Furniture & decor" subtitle="Ready-made stone pieces, sold per piece" right={<IconButton icon="add" accessibilityLabel="New piece" variant="tinted" onPress={addNew} />} />}
    >
      <QueryView query={query}>
        {(all) => (
          <>
            {all.length > 0 ? (
              <View>
                <TabChips tabs={LISTING_TABS.map((t) => ({ key: t.key, label: t.label, count: counts[t.key] }))} value={tab} onChange={setTab} />
                <View style={s.search}>
                  <Input placeholder="Search by title, stone, city or FD number" icon="search-outline" value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" accessibilityLabel="Search your pieces" />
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
              ListHeaderComponent={
                openInquiries > 0 ? (
                  <Banner tone="success" icon="chatbubbles-outline" message={`StoneMarket is handling ${openInquiries} ${openInquiries === 1 ? 'inquiry' : 'inquiries'} for you`} style={s.banner} />
                ) : null
              }
              ListEmptyComponent={
                all.length === 0 ? (
                  <EmptyState icon="cube-outline" title="No furniture or decor pieces yet" message="List tables, basins, fountains, vases and other ready-made stone pieces. Buyers ask through StoneMarket." actionLabel="List your first piece" onAction={addNew} />
                ) : (
                  <EmptyState icon="search-outline" title={search.trim() ? 'No piece matches your search' : 'Nothing in this tab'} />
                )
              }
              renderItem={({ item }) => {
                const note = noteOf(item);
                return (
                  <View style={s.row}>
                    <ItemCard
                      title={item.title}
                      subtitle={[FURNITURE_CATEGORY_SINGULAR[item.category] ?? item.category, item.stoneUsed, item.city, item.refNumber].filter(Boolean).join(' · ')}
                      price={furniturePriceLabel(item)}
                      coverUrl={item.coverUrl}
                      placeholderIcon="cube-outline"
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
        description={menuRow ? listingStatusMeta(menuRow.status).label : undefined}
        actions={menuRow ? actionsOf(menuRow) : []}
        onClose={() => setMenuId(null)}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  search: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.sm },
  content: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.xxxl },
  banner: { marginHorizontal: t.layout.screenPadding, marginBottom: t.spacing.md },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
}));
