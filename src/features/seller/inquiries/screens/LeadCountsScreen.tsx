import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, EmptyState, Screen, usePullToRefresh } from '@/ui';

import { useMyBlocks } from '../../blocks/api';
import { ItemCard, LineGate, QueryView, StackHeader, listingStatusMeta } from '../../kit';
import { useMyMachinery } from '../../machinery/api';
import { sellerRoutes } from '../../routes';
import { leadCountLine, leadCountRows, leadTotals, type LeadCountSource } from '../model';

interface LeadCopy {
  title: string;
  subtitle: string;
  noun: readonly [string, string];
  /** What the team does with these leads — the seller never gets the buyer or a thread. */
  about: string;
  emptyTitle: string;
  emptyMessage: string;
  listLabel: string;
  listPath: string;
  icon: 'construct-outline' | 'layers-outline';
}

const MACHINERY: LeadCopy = {
  title: 'Machinery inquiries',
  subtitle: 'Handled by the StoneMarket team',
  noun: ['inquiry', 'inquiries'],
  about: 'StoneMarket talks to each buyer and contacts you when a deal is serious. You see how many inquiries each machine has — buyer details are never shared.',
  emptyTitle: 'No machinery inquiries yet',
  emptyMessage: 'When a buyer asks about one of your machines, it is counted here. Keep your machines live with a clear video.',
  listLabel: 'Your machines',
  listPath: sellerRoutes.section('machinery'),
  icon: 'construct-outline',
};

const BLOCKS: LeadCopy = {
  title: 'Block quote requests',
  subtitle: 'Handled by the StoneMarket team',
  noun: ['quote request', 'quote requests'],
  about: 'StoneMarket answers each quote request and contacts you when a buyer is serious. You see how many requests each lot has — buyer details are never shared.',
  emptyTitle: 'No quote requests yet',
  emptyMessage: 'When a buyer asks for a quote on one of your block lots, it is counted here.',
  listLabel: 'Your block lots',
  listPath: sellerRoutes.section('blocks'),
  icon: 'layers-outline',
};

/** /dashboard/machinery/inquiries — inquiry counts per machine (`GET /api/machinery/mine`; the API has no seller route for the leads themselves). */
export function MachineryInquiriesScreen() {
  return (
    <LineGate line="machinery">
      <MachineryLeads />
    </LineGate>
  );
}

/** /dashboard/blocks/inquiries — quote-request counts per lot (`GET /api/blocks/mine`). */
export function BlockInquiriesScreen() {
  return (
    <LineGate line="blocks">
      <BlockLeads />
    </LineGate>
  );
}

function MachineryLeads() {
  return <LeadCounts copy={MACHINERY} query={useMyMachinery()} />;
}

function BlockLeads() {
  return <LeadCounts copy={BLOCKS} query={useMyBlocks()} />;
}

interface LeadQuery {
  data: readonly LeadCountSource[] | undefined;
  error: unknown;
  isPending: boolean;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
}

function LeadCounts({ copy, query }: { copy: LeadCopy; query: LeadQuery }) {
  const s = useStyles();
  const router = useRouter();
  const { refetch } = query;
  const refresh = usePullToRefresh(() => refetch());
  const openList = () => router.push(href(copy.listPath));
  return (
    <Screen mode="fixed" edges={['top']} header={<StackHeader title={copy.title} subtitle={copy.subtitle} fallback={copy.listPath} />}>
      <QueryView query={query}>
        {(all) => {
          const rows = leadCountRows(all);
          const totals = leadTotals(rows);
          return (
            <FlashList
              data={rows}
              keyExtractor={(row) => row.id}
              refreshing={refresh.refreshing}
              onRefresh={refresh.onRefresh}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={s.content}
              ListHeaderComponent={
                <View style={s.head}>
                  {totals.open > 0 ? (
                    <Banner tone="success" icon="chatbubbles-outline" message={`StoneMarket is handling ${totals.open} ${totals.open === 1 ? copy.noun[0] : copy.noun[1]} for you`} />
                  ) : null}
                  <Banner tone="info" icon="shield-checkmark-outline" message={copy.about} />
                </View>
              }
              ListEmptyComponent={<EmptyState icon={copy.icon} title={copy.emptyTitle} message={copy.emptyMessage} actionLabel={copy.listLabel} onAction={openList} />}
              renderItem={({ item }) => (
                <View style={s.row}>
                  <ItemCard
                    title={item.title}
                    subtitle={item.refNumber}
                    coverUrl={item.coverUrl}
                    placeholderIcon={copy.icon}
                    status={listingStatusMeta(item.status)}
                    note={leadCountLine(item, copy.noun)}
                  />
                </View>
              )}
            />
          );
        }}
      </QueryView>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.xxxl },
  head: { gap: t.spacing.sm, paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
  row: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
}));
