import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, EmptyState, IconButton, Input, Screen, showToast, usePullToRefresh } from '@/ui';
import { BLOCK_GRADE_LABELS, BLOCK_STONE_TYPE_LABELS, type BlockGrade, type BlockStoneType } from '@shared/blocks-schema';
import { countryName, flagEmoji } from '@shared/seller-schema';

import { ActionSheet, ItemCard, LineGate, ListSkeleton, QueryView, StackHeader, TabChips, listingStatusMeta, matchesSearch, sharePublicLink, timeAgo, type SheetAction, type StatusMeta } from '../../kit';
import { sellerRoutes } from '../../routes';
import { cardStats, useListingStats } from '../../stats';
import { useDeleteBlock, useMyBlocks } from '../api';
import { BLOCK_TABS, countByTab, failedVideoReason, inTab, priceText, type BlockTabKey } from '../model';
import { publicBlockPath } from '../public-path';
import type { BlockRow } from '../types';

/** "Paused" = archived by StoneMarket — the web list's word (a seller cannot archive a lot). */
const statusMeta = (status: string): StatusMeta => (status === 'archived' ? { label: 'Paused', tone: 'neutral' } : listingStatusMeta(status));

const requests = (n: number): string => `${n} quote ${n === 1 ? 'request' : 'requests'}`;

/** The web row's line: stone type · country of origin · grade · blocks · ref · updated. */
const subtitleOf = (m: BlockRow): string =>
  [
    BLOCK_STONE_TYPE_LABELS[m.stoneType as BlockStoneType],
    m.originCountry ? `${flagEmoji(m.originCountry)} ${countryName(m.originCountry)}` : null,
    BLOCK_GRADE_LABELS[m.grade as BlockGrade],
    `${m.blocksAvailable} block${m.blocksAvailable === 1 ? '' : 's'}`,
    m.refNumber,
    timeAgo(m.updatedAt),
  ]
    .filter(Boolean)
    .join(' · ');

const noteOf = (m: BlockRow): { text: string; tone: 'muted' | 'danger' | 'warning' } | null => {
  if (m.status === 'rejected' && m.rejectionReason) return { text: `Reason: ${m.rejectionReason}`, tone: 'danger' };
  const failed = failedVideoReason(m);
  if (failed) return { text: failed, tone: 'danger' };
  if ((m.openInquiryCount ?? 0) > 0) return { text: `StoneMarket is handling ${requests(m.openInquiryCount ?? 0)} for you`, tone: 'muted' };
  return null;
};

function BlocksList() {
  const s = useStyles();
  const router = useRouter();
  const query = useMyBlocks();
  const rows = query.data;
  const stats = useListingStats('blocks', !!rows?.some((m) => m.status === 'active'));
  const refresh = usePullToRefresh(() => Promise.all([query.refetch(), stats.refetch()]));
  const remove = useDeleteBlock();

  const [tab, setTab] = useState<BlockTabKey>('all');
  const [search, setSearch] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);
  const menuRow = rows?.find((m) => m.id === menuId) ?? null;

  const openForm = (id?: string) => router.push(href(sellerRoutes.sectionForm('blocks', id)));

  const confirmDelete = (m: BlockRow) => {
    const count = m.inquiryCount ?? 0;
    Alert.alert(
      'Remove this block lot?',
      `"${m.title}" is deleted for good${m.status === 'active' ? ' and leaves the site' : ''}${count > 0 ? `, together with the record of its ${requests(count)}` : ''}. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () =>
            remove.mutate(m.id, {
              onSuccess: () => showToast({ kind: 'success', message: 'Block lot removed.' }),
              onError: (e) => showToast({ kind: 'error', message: errorMessage(e) }),
            }),
        },
      ],
    );
  };

  const actionsFor = (m: BlockRow): SheetAction[] => [
    { key: 'edit', label: 'Edit', icon: 'create-outline', onPress: () => openForm(m.id) },
    ...(m.status === 'active'
      ? [{ key: 'share', label: 'Share link', subtitle: 'The public page on stonemarket.pk', icon: 'share-social-outline' as const, onPress: () => void sharePublicLink(publicBlockPath(m), m.title) }]
      : []),
    { key: 'delete', label: 'Remove', icon: 'trash-outline', tone: 'danger', onPress: () => confirmDelete(m) },
  ];

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={<StackHeader title="My block lots" subtitle="Buyers reach you through StoneMarket only" right={<IconButton icon="add" accessibilityLabel="List a block lot" onPress={() => openForm()} />} />}
    >
      <QueryView query={query} skeleton={<ListSkeleton />}>
        {(all) => {
          const counts = countByTab(all);
          const visible = all.filter((m) => inTab(m.status, tab) && matchesSearch(search, m.title, m.refNumber, m.stoneName, m.quarry, countryName(m.originCountry ?? '')));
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
                    <TabChips tabs={BLOCK_TABS.map((t) => ({ key: t.key, label: t.label, count: counts[t.key] }))} value={tab} onChange={setTab} />
                    <View style={s.padded}>
                      <Input placeholder="Search your block lots" icon="search-outline" value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" accessibilityLabel="Search your block lots" />
                      {open > 0 ? <Banner tone="success" icon="chatbubbles-outline" message={`StoneMarket is handling ${requests(open)} for you.`} /> : null}
                    </View>
                  </View>
                ) : null
              }
              ListEmptyComponent={
                all.length ? (
                  <EmptyState icon="search-outline" title="Nothing here" message={search.trim() ? 'No block lot matches your search in this tab.' : 'Nothing in this tab.'} />
                ) : (
                  <EmptyState
                    icon="cube-outline"
                    title="No block lots listed yet"
                    message="Pakistani quarries sell for export, suppliers abroad sell into Pakistan. List a lot with a video of the block face — buyers reach you through StoneMarket only."
                    actionLabel="List your first lot"
                    onAction={() => openForm()}
                  />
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
                      placeholderIcon="cube-outline"
                      status={statusMeta(m.status)}
                      note={note?.text}
                      noteTone={note?.tone}
                      stats={m.status === 'active' ? (() => { const st = cardStats(stats.data, m.id); return st ? { ...st, inquiriesLabel: st.inquiries === 1 ? 'quote request' : 'quote requests' } : null; })() : null}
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

export function BlocksListScreen() {
  return (
    <LineGate line="blocks">
      <BlocksList />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingBottom: t.spacing.xxxl },
  head: { gap: t.spacing.xs, paddingBottom: t.spacing.sm },
  padded: { gap: t.spacing.md, paddingHorizontal: t.layout.screenPadding },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
}));
