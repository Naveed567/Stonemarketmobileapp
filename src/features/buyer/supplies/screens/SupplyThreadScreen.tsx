import { Image } from 'expo-image';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { isApiError } from '@/api';
import { SignInPrompt } from '@/features/common/ComingSoon';
import { StackHeader, ThreadView, VerticalGate, useTeamContact } from '@/features/buyer/kit';
import { useRefetchOnNotification } from '@/features/notifications';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { Badge, Banner, Card, EmptyState, ErrorState, Icon, IconButton, Screen, Skeleton, Text, usePullToRefresh } from '@/ui';

import { leadFollowUpText } from '../../machinery/common/lead';
import { idFromSlug } from '../../machinery/common/slug';
import { suppliesKeys, useSendSupplyMessage, useSupplyInquiry } from '../api';
import { SUPPLY_CLOSED_NOTE, quantityWantedText, supplyInquiryStatusMeta, supplyPrice, supplySlug, supplyThreadClosed, toSupplyThreadMessages } from '../model';
import type { SupplyInquiry } from '../types';

const INQUIRIES_KEY = suppliesKeys.inquiries();

/**
 * /inquiries/supplies/[id] — the buyer's conversation about a supply item.
 * The StoneMarket team answers (a seller's reply shows as "Seller", never a
 * name); a won / lost inquiry has no composer. Supplies are leads only — there
 * is no order, and the buyer learns of a quote from the status and the thread.
 * Re-read on a notification and every 20 s while the screen is in front.
 */
export function SupplyThreadScreen() {
  return (
    <VerticalGate vertical="supplies">
      <Thread />
    </VerticalGate>
  );
}

function Thread() {
  const s = useStyles();
  const router = useRouter();
  const focused = useIsFocused();
  const signedIn = useIsSignedIn('buyer');
  const team = useTeamContact();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = idFromSlug(params.id);
  const query = useSupplyInquiry(id, focused);
  const send = useSendSupplyMessage(id ?? '');
  const { refetch } = query;
  const refresh = usePullToRefresh(() => refetch());
  useRefetchOnNotification('buyer', INQUIRIES_KEY);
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

  const title = inquiry.listing?.title ?? 'Supplies inquiry';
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
                onPress={() => team.openWhatsApp(leadFollowUpText('supplies', inquiry.refNumber, inquiry.listing?.title ?? null))}
              />
            ) : undefined
          }
        />
      }
    >
      <ThreadView
        messages={toSupplyThreadMessages(inquiry.messages)}
        header={<ThreadHeader inquiry={inquiry} />}
        onSend={(text) => send.mutateAsync(text)}
        closed={supplyThreadClosed(inquiry.status)}
        closedNote={SUPPLY_CLOSED_NOTE}
        placeholder="Message StoneMarket…"
        refreshing={refresh.refreshing}
        onRefresh={refresh.onRefresh}
      />
    </Screen>
  );
}

function ThreadHeader({ inquiry }: { inquiry: SupplyInquiry }) {
  const s = useStyles();
  const router = useRouter();
  const status = supplyInquiryStatusMeta(inquiry.status);
  const { listing } = inquiry;
  const price = listing ? supplyPrice(listing) : null;
  const wanted = quantityWantedText(inquiry.quantity, listing?.priceUnit);
  return (
    <View style={s.header}>
      <Pressable
        accessibilityRole={listing ? 'button' : undefined}
        accessibilityLabel={listing ? `${listing.title}, ${[price, listing.city].filter(Boolean).join(', ')}. Open the item.` : 'This item is no longer listed'}
        disabled={!listing}
        onPress={listing ? () => router.push(href(appRoutes.supplies(supplySlug(listing)))) : undefined}
        style={({ pressed }) => pressed && s.pressed}
      >
        <Card style={s.item}>
          <View style={s.thumb}>
            {listing?.coverUrl ? <Image source={{ uri: listing.coverUrl }} style={s.thumbImage} contentFit="cover" accessibilityIgnoresInvertColors /> : <Icon name="image-outline" size={22} color="subtle" />}
          </View>
          <View style={s.itemText}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {listing?.title ?? 'This item is no longer listed'}
            </Text>
            {listing ? (
              <Text variant="caption" numberOfLines={1}>
                {[price, listing.city].filter(Boolean).join(' · ')}
              </Text>
            ) : null}
            {wanted ? (
              <Text variant="caption" numberOfLines={1}>
                {wanted}
              </Text>
            ) : null}
          </View>
          <Badge label={status.label} tone={status.tone} />
        </Card>
      </Pressable>
      <Banner tone="info" icon="shield-checkmark-outline" message="The StoneMarket team is in this chat — we confirm the price, stock and delivery with the seller for you. No direct payments to sellers." />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  loading: { gap: t.spacing.md, paddingTop: t.spacing.lg },
  right: { alignSelf: 'flex-end' },
  header: { gap: t.spacing.md, paddingTop: t.spacing.sm, paddingBottom: t.spacing.sm },
  pressed: { opacity: 0.88 },
  item: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  thumb: { width: 56, height: 56, borderRadius: t.radii.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  thumbImage: { width: '100%', height: '100%' },
  itemText: { flex: 1, gap: 1 },
}));
