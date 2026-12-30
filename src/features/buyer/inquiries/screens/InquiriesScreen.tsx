import { FlashList } from '@shopify/flash-list';
import { useIsFocused, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useFlags } from '@/config/hooks';
import { formatDateTime, useTeamContact } from '@/features/buyer/kit';
import { SignInPrompt } from '@/features/common/ComingSoon';
import { TabHeader } from '@/features/common/TabHeader';
import { useRefetchOnNotification } from '@/features/notifications';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Banner, Button, Chip, EmptyState, ErrorState, Screen, Sheet, Text, usePullToRefresh } from '@/ui';

import { inquiryKeys, useBuyerInquiries } from '../api';
import { InquiryRowCard, InquiryRowSkeleton } from '../components/InquiryRowCard';
import { activeFilter, countBySection, mergeInquiryRows, type InquiryFilter, type InquiryRow } from '../list-model';
import { VERTICAL_LABELS, inquiryStatusMeta } from '../status';

const SKELETONS = [0, 1, 2, 3];

/**
 * The Inquiries tab: every inquiry the buyer sent, all sections in one list
 * (newest activity first) with a section filter. Threads open their
 * conversation; machinery / blocks requests are status-only (the API has no
 * thread for them) and open a status sheet. Guests see the sign-in prompt.
 */
export function InquiriesScreen() {
  const signedIn = useIsSignedIn('buyer');
  if (!signedIn) {
    return (
      <Screen edges={['top']} padded={false} header={<TabHeader title="Inquiries" />}>
        <SignInPrompt role="buyer" icon="chatbubbles-outline" title="Follow your inquiries" message="Sign in to see the inquiries you sent and the answers from StoneMarket." />
      </Screen>
    );
  }
  return <InquiryList />;
}

function InquiryList() {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const flags = useFlags();
  const inquiries = useBuyerInquiries(flags, focused);
  const { refetch } = inquiries;
  const refresh = usePullToRefresh(useCallback(() => refetch(), [refetch]));
  const [picked, setPicked] = useState<InquiryFilter>('all');
  const [lead, setLead] = useState<InquiryRow | null>(null);
  useRefetchOnNotification('buyer', inquiryKeys.all());

  const filter = activeFilter(picked, flags);
  const rows = mergeInquiryRows(inquiries.lists, filter);
  const counts = countBySection(inquiries.lists);
  const open = useCallback(
    (row: InquiryRow) => {
      if (row.thread) router.push(href(appRoutes.inquiryThread(row.vertical, row.id)));
      else setLead(row);
    },
    [router],
  );

  const header = (
    <TabHeader
      title="Inquiries"
      right={<Button label="Orders" icon="receipt-outline" variant="secondary" size="sm" accessibilityLabel="My orders" onPress={() => router.push(href(appRoutes.orders()))} />}
    />
  );

  const empty = inquiries.isPending ? (
    <View style={s.skeletons}>
      {SKELETONS.map((i) => (
        <InquiryRowSkeleton key={i} />
      ))}
    </View>
  ) : inquiries.error ? (
    <ErrorState error={inquiries.error} title="Could not load your inquiries" onRetry={() => void inquiries.refetch()} retrying={inquiries.isRefetching} />
  ) : filter !== 'all' && counts.all > 0 ? (
    <EmptyState icon="chatbubbles-outline" title={`No ${VERTICAL_LABELS[filter].toLowerCase()} inquiries`} message="Your inquiries in other sections are under All." actionLabel="Show all" onAction={() => setPicked('all')} />
  ) : (
    <EmptyState
      icon="chatbubbles-outline"
      title="No inquiries yet"
      message="Send a message from any listing — the StoneMarket team confirms the rate and availability and replies here."
      actionLabel="Browse listings"
      onAction={() => router.push(href(appRoutes.buyerHome))}
    />
  );

  return (
    <Screen mode="fixed" edges={['top']} header={header}>
      <FlashList
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={({ item }) => (
          <View style={s.cell}>
            <InquiryRowCard row={item} showSection={filter === 'all' && inquiries.verticals.length > 1} onPress={open} />
          </View>
        )}
        ListHeaderComponent={
          <View>
            {inquiries.verticals.length > 1 && counts.all > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
                <Chip label="All" count={counts.all} selected={filter === 'all'} onPress={() => setPicked('all')} />
                {inquiries.verticals.map((v) => (
                  <Chip key={v} label={VERTICAL_LABELS[v]} count={counts[v]} selected={filter === v} onPress={() => setPicked(v)} />
                ))}
              </ScrollView>
            ) : null}
            {inquiries.failed.length > 0 ? (
              <Banner
                tone="warning"
                message={`Could not load ${inquiries.failed.map((v) => VERTICAL_LABELS[v].toLowerCase()).join(', ')} inquiries — the list may be incomplete.`}
                actionLabel="Try again"
                onAction={() => void inquiries.refetch()}
                style={s.banner}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={empty}
        refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      />
      <LeadSheet row={lead} onClose={() => setLead(null)} />
    </Screen>
  );
}

/** A status-only request (machinery / blocks): what was asked, where it stands, and the StoneMarket desk on WhatsApp. */
function LeadSheet({ row, onClose }: { row: InquiryRow | null; onClose: () => void }) {
  const s = useStyles();
  const team = useTeamContact();
  const status = row ? inquiryStatusMeta(row.vertical, row.status) : null;
  return (
    <Sheet
      visible={!!row}
      onClose={onClose}
      title={row?.title ?? 'Request'}
      description={row ? [row.ref, VERTICAL_LABELS[row.vertical]].filter(Boolean).join(' · ') : undefined}
      footer={
        row && team.whatsappNumber ? (
          <Button
            label="Message StoneMarket"
            icon="logo-whatsapp"
            onPress={() => team.openWhatsApp(`Assalam o alaikum, about my request ${row.ref ?? ''} (${row.title}) — `)}
          />
        ) : undefined
      }
    >
      {row && status ? (
        <View style={s.lead}>
          <Badge label={status.label} tone={status.tone} />
          {row.detail ? <Text variant="bodyStrong">{row.detail}</Text> : null}
          <Text>{row.preview}</Text>
          <Text variant="caption">Last update {formatDateTime(row.updatedAt)}</Text>
          <Text variant="caption">A StoneMarket advisor handles this request and calls you — there is no chat for it.</Text>
        </View>
      ) : null}
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.xxxl },
  cell: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
  chips: { gap: t.spacing.sm, paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md },
  banner: { marginHorizontal: t.layout.screenPadding, marginBottom: t.spacing.md },
  skeletons: { gap: t.spacing.md, paddingHorizontal: t.layout.screenPadding },
  lead: { gap: t.spacing.sm, paddingBottom: t.spacing.sm },
}));
