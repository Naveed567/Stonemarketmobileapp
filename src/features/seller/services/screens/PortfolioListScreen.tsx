import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { EmptyState, IconButton, Input, Screen, Text, showToast, usePullToRefresh } from '@/ui';
import { FIXER_LIMITS } from '@shared/fixers-schema';

import { ActionSheet, ItemCard, LineGate, ListSkeleton, QueryView, StackHeader, TabChips, matchesSearch, type SheetAction } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useDeleteItem, useMyFixer } from '../api';
import { ITEM_TABS, countByItemTab, inItemTab, itemCoverUrl, itemStatusMeta, itemSubtitle, needsCategory, type ItemTabKey } from '../item-model';
import type { FixerItem } from '../types';

function PortfolioList() {
  const s = useStyles();
  const router = useRouter();
  const query = useMyFixer();
  const refresh = usePullToRefresh(query.refetch);
  const remove = useDeleteItem();

  const [tab, setTab] = useState<ItemTabKey>('all');
  const [search, setSearch] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);
  const fixer = query.data?.fixer ?? null;
  const menuRow = fixer?.items.find((it) => it.id === menuId) ?? null;
  const full = (fixer?.items.length ?? 0) >= FIXER_LIMITS.maxItems;

  const openForm = (id?: string) => router.push(href(sellerRoutes.servicesPortfolioForm(id)));
  const addNew = () => {
    if (full) showToast({ kind: 'error', message: `Maximum ${FIXER_LIMITS.maxItems} portfolio items` });
    else openForm();
  };

  const confirmDelete = (it: FixerItem) =>
    Alert.alert('Remove this item?', `"${it.title}" and its photos are deleted for good${it.status === 'approved' ? ' and leave your public page' : ''}. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          remove.mutate(it.id, {
            onSuccess: () => showToast({ kind: 'success', message: 'Removed.' }),
            onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Could not remove.') }),
          }),
      },
    ]);

  const actionsFor = (it: FixerItem): SheetAction[] => [
    { key: 'edit', label: 'Edit', icon: 'create-outline', onPress: () => openForm(it.id) },
    { key: 'delete', label: 'Remove', icon: 'trash-outline', tone: 'danger', onPress: () => confirmDelete(it) },
  ];

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={
        <StackHeader
          title="Portfolio"
          subtitle={fixer ? `${fixer.approvedItems} approved · ${fixer.items.length} total` : undefined}
          fallback={sellerRoutes.services}
          right={fixer ? <IconButton icon="add" accessibilityLabel="Add a portfolio item" onPress={addNew} /> : undefined}
        />
      }
    >
      <QueryView query={query} skeleton={<ListSkeleton />}>
        {(data) => {
          const me = data.fixer;
          if (!me)
            return (
              <EmptyState
                icon="hammer-outline"
                title="Create your provider profile first"
                message="The portfolio hangs off your profile."
                actionLabel="Create profile"
                onAction={() => router.push(href(sellerRoutes.servicesProfile))}
              />
            );
          const all = me.items;
          const counts = countByItemTab(all);
          const visible = all.filter((it) => inItemTab(it.status, tab) && matchesSearch(search, it.title, it.city, it.stoneUsed, itemSubtitle(it, me.serviceType)));
          return (
            <FlashList
              data={visible}
              keyExtractor={(it) => it.id}
              refreshing={refresh.refreshing}
              onRefresh={refresh.onRefresh}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={s.content}
              ListHeaderComponent={
                all.length ? (
                  <View style={s.head}>
                    <TabChips tabs={ITEM_TABS.map((t) => ({ key: t.key, label: t.label, count: counts[t.key] }))} value={tab} onChange={setTab} />
                    <View style={s.padded}>
                      <Input placeholder="Search your portfolio" icon="search-outline" value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" accessibilityLabel="Search your portfolio" />
                      <Text variant="caption">
                        {FIXER_LIMITS.minApprovedItems} approved item makes an approved profile live. Up to {FIXER_LIMITS.maxItems} items.
                      </Text>
                    </View>
                  </View>
                ) : null
              }
              ListEmptyComponent={
                all.length ? (
                  <EmptyState icon="search-outline" title="Nothing here" message={search.trim() ? 'No item matches your search in this tab.' : 'Nothing in this tab.'} />
                ) : (
                  <EmptyState
                    icon="images-outline"
                    title="No work yet"
                    message={`Add a finished job with photos — flooring, stairs, a countertop — and tag its category. Up to ${FIXER_LIMITS.maxItemPhotos} photos per item.`}
                    actionLabel="Add your first item"
                    onAction={addNew}
                  />
                )
              }
              renderItem={({ item: it }) => {
                const untagged = needsCategory(it, me.serviceType);
                return (
                  <View style={s.row}>
                    <ItemCard
                      title={it.title}
                      subtitle={itemSubtitle(it, me.serviceType)}
                      coverUrl={itemCoverUrl(it)}
                      placeholderIcon="images-outline"
                      status={itemStatusMeta(it.status)}
                      note={it.status === 'rejected' && it.rejectionReason ? `Reason: ${it.rejectionReason}` : untagged ? 'Choose a category so StoneMarket can review this item again.' : null}
                      noteTone={it.status === 'rejected' && it.rejectionReason ? 'danger' : 'warning'}
                      onPress={() => openForm(it.id)}
                      onMenu={() => setMenuId(it.id)}
                    />
                  </View>
                );
              }}
            />
          );
        }}
      </QueryView>
      <ActionSheet visible={!!menuRow} title={menuRow?.title} actions={menuRow ? actionsFor(menuRow) : []} onClose={() => setMenuId(null)} />
    </Screen>
  );
}

/** Portfolio — categorised work items of the provider (web: `/dashboard/services/portfolio`). */
export function PortfolioListScreen() {
  return (
    <LineGate line="services">
      <PortfolioList />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingBottom: t.spacing.xxxl },
  head: { gap: t.spacing.xs, paddingBottom: t.spacing.sm },
  padded: { gap: t.spacing.md, paddingHorizontal: t.layout.screenPadding },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
}));
