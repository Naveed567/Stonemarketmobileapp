import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { SignInPrompt } from '@/features/common/ComingSoon';
import { blockQuantityText } from '@/features/buyer/inquiries/list-model';
import { StackHeader, VerticalGate, useTeamContact } from '@/features/buyer/kit';
import { LeadView } from '@/features/buyer/machinery/common/LeadView';
import { findLead, leadFollowUpText } from '@/features/buyer/machinery/common/lead';
import { idFromSlug } from '@/features/buyer/machinery/common/slug';
import { useRefetchOnNotification } from '@/features/notifications';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { privateKey, useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, EmptyState, ErrorState, Screen, Skeleton, usePullToRefresh } from '@/ui';

import { useMyBlockInquiries } from '../api';
import { blockSlug, leadListingLine, leadTargetText } from '../model';

const INQUIRIES_KEY = privateKey('buyer', 'inquiries');

/**
 * /inquiries/blocks/[id] — a block quote request of the signed-in buyer.
 * Status only: there is no thread (StoneMarket follows up by phone / WhatsApp)
 * and the buyer API sends no quote figures. The API has no per-request route —
 * the row comes from `GET /api/blocks/my-inquiries`.
 */
export function BlockLeadScreen() {
  return (
    <VerticalGate vertical="blocks">
      <Lead />
    </VerticalGate>
  );
}

function Lead() {
  const s = useStyles();
  const router = useRouter();
  const signedIn = useIsSignedIn('buyer');
  const team = useTeamContact();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = idFromSlug(params.id);
  const query = useMyBlockInquiries();
  const { refetch } = query;
  const refresh = usePullToRefresh(() => refetch());
  useRefetchOnNotification('buyer', INQUIRIES_KEY);
  const lead = findLead(query.data, id);
  const header = <StackHeader title="Block quote request" subtitle={lead?.refNumber ?? undefined} fallback={appRoutes.inquiries} />;

  if (!signedIn)
    return (
      <Screen header={header}>
        <SignInPrompt role="buyer" icon="document-text-outline" title="Sign in to see this request" message="Your requests and where they stand are kept in your account." />
      </Screen>
    );

  if (!lead)
    return (
      <Screen header={header} refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}>
        {query.isPending ? (
          <View style={s.loading}>
            <Skeleton height={84} radius={16} />
            <Skeleton height={220} radius={16} />
            <Skeleton height={120} radius={16} />
          </View>
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />
        ) : (
          <EmptyState
            icon="document-text-outline"
            title="Request not found"
            message="It may belong to another account, or it was sent before you signed in."
            actionLabel="Back to inquiries"
            onAction={() => router.replace(href(appRoutes.inquiries))}
          />
        )}
      </Screen>
    );

  const { listing } = lead;
  return (
    <Screen header={header} refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />} contentStyle={s.content}>
      <LeadView
        refNumber={lead.refNumber}
        status={lead.status}
        createdAt={lead.createdAt}
        updatedAt={lead.updatedAt}
        listing={listing ? { title: listing.title, subtitle: leadListingLine(listing), coverUrl: listing.coverUrl } : null}
        noListingTitle="Block quote request"
        onOpenListing={listing ? () => router.push(href(appRoutes.blocks(blockSlug(listing)))) : undefined}
        details={[
          ['Quantity', blockQuantityText(lead)],
          ['Target price', leadTargetText(lead.targetPriceUsd)],
        ]}
        message={lead.message}
        onWhatsApp={team.whatsappNumber ? () => team.openWhatsApp(leadFollowUpText('block quote', lead.refNumber, listing?.title ?? null)) : undefined}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  loading: { gap: t.spacing.lg, paddingTop: t.spacing.lg },
  content: { paddingBottom: t.spacing.xxxl },
}));
