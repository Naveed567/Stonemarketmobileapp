import { Image } from 'expo-image';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { isApiError } from '@/api';
import { StackHeader, ThreadView, useTeamContact } from '@/features/buyer/kit';
import { SignInPrompt } from '@/features/common/ComingSoon';
import { useRefetchOnNotification } from '@/features/notifications';
import { href } from '@/navigation/links';
import { appRoutes, idFromListingParam } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { Badge, Banner, Card, EmptyState, ErrorState, Icon, IconButton, Screen, Skeleton, Text, usePullToRefresh } from '@/ui';

import { inquiryKeys, useInquiryThread, useSendInquiryMessage } from '../api';
import { stonePriceLabel, toThreadMessages } from '../list-model';
import { CLOSED_NOTE, inquiryStatusMeta, isConverted, isThreadClosed } from '../status';
import type { ThreadInquiry } from '../types';

/**
 * /inquiries/[id] — the buyer's conversation about a stone listing. The
 * StoneMarket team answers (a seller's reply shows as "Seller", never a
 * name); a closed inquiry has no composer; one that became an order links to
 * My orders. Re-read every 20 s while in front and whenever a notification
 * arrives.
 */
export function InquiryThreadScreen() {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const signedIn = useIsSignedIn('buyer');
  const team = useTeamContact();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = idFromListingParam(params.id);
  const query = useInquiryThread(id, focused);
  const send = useSendInquiryMessage(id ?? '');
  const { refetch } = query;
  const refresh = usePullToRefresh(() => refetch());
  useRefetchOnNotification('buyer', inquiryKeys.thread(id ?? ''));
  const inquiry = query.data;

  if (!signedIn)
    return (
      <Screen header={<StackHeader title="Inquiry" fallback={appRoutes.inquiries} />}>
        <SignInPrompt role="buyer" icon="chatbubbles-outline" title="Sign in to read this conversation" message="Your inquiries and the answers from StoneMarket are kept in your account." />
      </Screen>
    );

  if (!inquiry) {
    const missing = !id || (query.isError && isApiError(query.error) && (query.error.isNotFound || query.error.status === 403));
    return (
      <Screen header={<StackHeader title="Inquiry" fallback={appRoutes.inquiries} />}>
        {missing ? (
          <EmptyState
            icon="chatbubbles-outline"
            title="Inquiry not found"
            message="This conversation may have been removed, or it belongs to another account."
            actionLabel="Back to inquiries"
            onAction={() => router.replace(href(appRoutes.inquiries))}
          />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />
        ) : (
          <View style={s.loading}>
            <Skeleton height={84} radius={16} />
            <Skeleton height={44} width="70%" radius={16} />
            <Skeleton height={44} width="55%" radius={16} style={s.right} />
            <Skeleton height={44} width="65%" radius={16} />
          </View>
        )}
      </Screen>
    );
  }

  const title = inquiry.listing?.stoneName || inquiry.listing?.title || 'Inquiry';
  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={
        <StackHeader
          title={title}
          subtitle={inquiry.refNumber ?? undefined}
          fallback={appRoutes.inquiries}
          right={
            team.whatsappNumber ? (
              <IconButton
                icon="logo-whatsapp"
                accessibilityLabel="Ask StoneMarket on WhatsApp"
                variant="surface"
                onPress={() => team.openWhatsApp(`Assalam o alaikum, about my inquiry ${inquiry.refNumber ?? ''} (${title}) — `)}
              />
            ) : undefined
          }
        />
      }
    >
      <ThreadView
        messages={toThreadMessages(inquiry.messages)}
        header={<ThreadHeader inquiry={inquiry} />}
        onSend={(text) => send.mutateAsync(text)}
        closed={isThreadClosed(inquiry.status)}
        closedNote={CLOSED_NOTE}
        placeholder="Message StoneMarket…"
        refreshing={refresh.refreshing}
        onRefresh={refresh.onRefresh}
      />
    </Screen>
  );
}

function ThreadHeader({ inquiry }: { inquiry: ThreadInquiry }) {
  const s = useStyles();
  const router = useRouter();
  const status = inquiryStatusMeta('stone', inquiry.status);
  const { listing } = inquiry;
  const price = listing ? stonePriceLabel(listing) : null;
  return (
    <View style={s.header}>
      {listing ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${listing.stoneName || listing.title}, ${price}, ${listing.city}. Open the listing.`}
          onPress={() => router.push(href(appRoutes.listingById(listing.id)))}
          style={({ pressed }) => pressed && s.pressed}
        >
          <Card style={s.listing}>
            <View style={s.thumb}>
              {listing.coverUrl ? <Image source={{ uri: listing.coverUrl }} style={s.thumbImage} contentFit="cover" accessibilityIgnoresInvertColors /> : <Icon name="image-outline" size={22} color="subtle" />}
            </View>
            <View style={s.listingText}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {listing.stoneName || listing.title}
              </Text>
              <Text variant="caption" numberOfLines={1}>
                {listing.title}
              </Text>
              <Text variant="caption" numberOfLines={1}>
                {price} · {listing.city}
              </Text>
            </View>
            <Badge label={status.label} tone={status.tone} />
          </Card>
        </Pressable>
      ) : (
        <Badge label={status.label} tone={status.tone} />
      )}
      {isConverted(inquiry.status) ? (
        <Banner tone="success" title="This inquiry became an order" message="Track the advance, dispatch and delivery in My orders." actionLabel="My orders" onAction={() => router.push(href(appRoutes.orders()))} />
      ) : (
        <Banner tone="info" icon="shield-checkmark-outline" message="The StoneMarket team is in this chat — we confirm the rate, quality and delivery with the seller for you. No direct payments to sellers." />
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  loading: { gap: t.spacing.md, paddingTop: t.spacing.lg },
  right: { alignSelf: 'flex-end' },
  header: { gap: t.spacing.md, paddingTop: t.spacing.sm, paddingBottom: t.spacing.sm },
  pressed: { opacity: 0.88 },
  listing: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  thumb: { width: 56, height: 56, borderRadius: t.radii.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  thumbImage: { width: '100%', height: '100%' },
  listingText: { flex: 1, gap: 1 },
}));
