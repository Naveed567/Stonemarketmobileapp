import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, EmptyState, IconButton, Input, Screen, showToast, usePullToRefresh } from '@/ui';
import { MACHINERY_CATEGORY_LABELS, machineTypeLabel, type MachineryCategory } from '@shared/machinery-schema';

import { ActionSheet, ItemCard, LineGate, ListSkeleton, QueryView, StackHeader, TabChips, listingStatusMeta, matchesSearch, sharePublicLink, timeAgo, type SheetAction, type StatusMeta } from '../../kit';
import { sellerRoutes } from '../../routes';
import { cardStats, useListingStats } from '../../stats';
import { useDeleteMachine, useMyMachinery } from '../api';
import { MACHINERY_TABS, countByTab, failedVideoReason, inTab, priceText, type MachineryTabKey } from '../model';
import { publicMachineryPath } from '../public-path';
import type { MachineryRow } from '../types';

/** "Paused" = archived by StoneMarket — the web list's word (a seller cannot archive a machine). */
const statusMeta = (status: string): StatusMeta => (status === 'archived' ? { label: 'Paused', tone: 'neutral' } : listingStatusMeta(status));

const subtitleOf = (m: MachineryRow): string =>
  [m.refNumber, MACHINERY_CATEGORY_LABELS[m.category as MachineryCategory] ?? machineTypeLabel(m.machineType), m.location, timeAgo(m.updatedAt)].filter(Boolean).join(' · ');

const noteOf = (m: MachineryRow): { text: string; tone: 'muted' | 'danger' | 'warning' } | null => {
  if (m.status === 'rejected' && m.rejectionReason) return { text: `Reason: ${m.rejectionReason}`, tone: 'danger' };
  const failed = failedVideoReason(m);
  if (failed) return { text: failed, tone: 'danger' };
  if ((m.openInquiryCount ?? 0) > 0) return { text: `StoneMarket is handling ${m.openInquiryCount} ${m.openInquiryCount === 1 ? 'inquiry' : 'inquiries'} for you`, tone: 'muted' };
  return null;
};

function MachineryList() {
  const s = useStyles();
  const router = useRouter();
  const query = useMyMachinery();
  const rows = query.data;
  const stats = useListingStats('machinery', !!rows?.some((m) => m.status === 'active'));
  const refresh = usePullToRefresh(() => Promise.all([query.refetch(), stats.refetch()]));
  const remove = useDeleteMachine();

  const [tab, setTab] = useState<MachineryTabKey>('all');
  const [search, setSearch] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);
  const menuRow = rows?.find((m) => m.id === menuId) ?? null;

  const openForm = (id?: string) => router.push(href(sellerRoutes.sectionForm('machinery', id)));

  const confirmDelete = (m: MachineryRow) => {
    const inquiries = m.inquiryCount ?? 0;
    Alert.alert(
      'Remove this machine listing?',
      `"${m.title}" is deleted for good${m.status === 'active' ? ' and leaves the site' : ''}${inquiries > 0 ? `, together with the record of its ${inquiries} ${inquiries === 1 ? 'inquiry' : 'inquiries'}` : ''}. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () =>
            remove.mutate(m.id, {
              onSuccess: () => showToast({ kind: 'success', message: 'Machine removed.' }),
              onError: (e) => showToast({ kind: 'error', message: errorMessage(e) }),
            }),
        },
      ],
    );
  };

  const actionsFor = (m: MachineryRow): SheetAction[] => [
    { key: 'edit', label: 'Edit', icon: 'create-outline', onPress: () => openForm(m.id) },
    ...(m.status === 'active'
      ? [{ key: 'share', label: 'Share link', subtitle: 'The public page on stonemarket.pk', icon: 'share-social-outline' as const, onPress: () => void sharePublicLink(publicMachineryPath(m), m.title) }]
      : []),
    { key: 'delete', label: 'Remove', icon: 'trash-outline', tone: 'danger', onPress: () => confirmDelete(m) },
  ];

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={<StackHeader title="My machines" subtitle="Buyers contact you through the StoneMarket team" right={<IconButton icon="add" accessibilityLabel="List a machine" onPress={() => openForm()} />} />}
    >
      <QueryView query={query} skeleton={<ListSkeleton />}>
        {(all) => {
          const counts = countByTab(all);
          const visible = all.filter((m) => inTab(m.status, tab) && matchesSearch(search, m.title, m.refNumber, m.make, m.model, m.location));
          const open = all.reduce((n, m) => n + (m.openInquiryCount ?? 0), 0);
          return (
            <FlashList
              data={visible}
              keyExtractor={(m) => m.id}
              refreshing={refresh.refreshing}
              onRefresh={refresh.onRefresh}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={s.content}
              ListHeaderComponent={
                all.length ? (
                  <View style={s.head}>
                    <TabChips tabs={MACHINERY_TABS.map((t) => ({ key: t.key, label: t.label, count: counts[t.key] }))} value={tab} onChange={setTab} />
                    <View style={s.padded}>
                      <Input placeholder="Search your machines" icon="search-outline" value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" accessibilityLabel="Search your machines" />
                      {open > 0 ? <Banner tone="success" icon="chatbubbles-outline" message={`StoneMarket is handling ${open} ${open === 1 ? 'inquiry' : 'inquiries'} for you.`} /> : null}
                    </View>
                  </View>
                ) : null
              }
              ListEmptyComponent={
                all.length ? (
                  <EmptyState icon="search-outline" title="Nothing here" message={search.trim() ? 'No machine matches your search in this tab.' : 'Nothing in this tab.'} />
                ) : (
                  <EmptyState icon="construct-outline" title="No machines listed yet" message="List a machine with a video of it running. StoneMarket reviews it, then handles buyer inquiries for you." actionLabel="List your first machine" onAction={() => openForm()} />
                )
              }
              renderItem={({ item: m }) => {
                const note = noteOf(m);
                return (
                  <View style={s.row}>
                    <ItemCard
                      title={m.title}
                      subtitle={subtitleOf(m)}
                      price={priceText(m)}
                      coverUrl={m.coverUrl}
                      placeholderIcon="construct-outline"
                      status={statusMeta(m.status)}
                      note={note?.text}
                      noteTone={note?.tone}
                      stats={m.status === 'active' ? cardStats(stats.data, m.id) : null}
                      onPress={() => openForm(m.id)}
                      onMenu={() => setMenuId(m.id)}
                    />
                  </View>
                );
              }}
            />
          );
        }}
      </QueryView>
      <ActionSheet visible={!!menuRow} title={menuRow?.title} description={menuRow?.refNumber ?? undefined} actions={menuRow ? actionsFor(menuRow) : []} onClose={() => setMenuId(null)} />
    </Screen>
  );
}

export function MachineryListScreen() {
  return (
    <LineGate line="machinery">
      <MachineryList />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingBottom: t.spacing.xxxl },
  head: { gap: t.spacing.xs, paddingBottom: t.spacing.sm },
  padded: { gap: t.spacing.md, paddingHorizontal: t.layout.screenPadding },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
}));
