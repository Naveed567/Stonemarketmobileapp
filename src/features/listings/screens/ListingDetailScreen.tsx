import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ALL_APPLICATION_LABELS } from '@shared/listing-schema';

import { isApiError } from '@/api';
import { InquirySheet } from '@/features/buyer/inquiry';
import { useTeamContact } from '@/features/buyer/kit';
import { SaveButton } from '@/features/buyer/saved';
import { trackCta, trackEvent } from '@/lib/analytics';
import { href, webUrl } from '@/navigation/links';
import { appRoutes, idFromListingParam } from '@/navigation/route-map';
import { useMode } from '@/session';
import { makeStyles } from '@/theme';
import { Badge, Button, Card, Divider, EmptyState, ErrorState, Icon, IconButton, PriceText, Skeleton, Text } from '@/ui';

import { recordListingView, useListing } from '../api';
import { MediaCarousel } from '../components/MediaCarousel';
import { formatListingPrice, isPriceOnRequest, listingSpecs, listingWhatsAppText, timeAgo } from '../format';

const applicationLabel = (key: string): string => (ALL_APPLICATION_LABELS as Record<string, string>)[key] ?? key.replace(/_/g, ' ');

/**
 * Stone listing detail: media (videos first), price, specs, description.
 * No seller contact details — ever. Every call to action goes to StoneMarket:
 * "Send message" opens the inquiry sheet (then the shared confirmation
 * screen), WhatsApp opens the StoneMarket desk. The heart saves the listing.
 */
export function ListingDetailScreen() {
  const s = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mode = useMode();
  const team = useTeamContact();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = idFromListingParam(params.id);
  const query = useListing(id);
  const listing = query.data;
  const [inquiryOpen, setInquiryOpen] = useState(false);

  // One view per open, buyers only (a seller looking at the marketplace is not an audience).
  const listingId = listing?.id;
  useEffect(() => {
    if (listingId && mode === 'buyer') recordListingView(listingId);
  }, [listingId, mode]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace(href(appRoutes.buyerHome)));
  const backButton = <IconButton icon="chevron-back" accessibilityLabel="Back" variant="overlay" onPress={goBack} />;

  if (!id || (query.isError && isApiError(query.error) && query.error.isNotFound)) {
    return (
      <SafeAreaView style={s.page}>
        <View style={s.plainBar}>
          <IconButton icon="chevron-back" accessibilityLabel="Back" variant="surface" onPress={goBack} />
        </View>
        <EmptyState
          icon="pricetag-outline"
          title="This listing is no longer available"
          message="It may have been sold or removed by the seller."
          actionLabel="Browse listings"
          onAction={() => router.replace(href(appRoutes.buyerHome))}
        />
      </SafeAreaView>
    );
  }

  if (query.isError) {
    return (
      <SafeAreaView style={s.page}>
        <View style={s.plainBar}>
          <IconButton icon="chevron-back" accessibilityLabel="Back" variant="surface" onPress={goBack} />
        </View>
        <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />
      </SafeAreaView>
    );
  }

  if (!listing) {
    return (
      <View style={s.page}>
        <Skeleton height={380} radius={0} />
        <View style={[s.overlayBar, { top: insets.top + 8 }]}>{backButton}</View>
        <View style={s.body}>
          <Skeleton width="75%" height={26} />
          <Skeleton width="45%" height={24} />
          <Skeleton width="35%" height={16} />
          <Skeleton height={120} radius={16} style={s.gapTop} />
          <Skeleton height={200} radius={16} />
        </View>
      </View>
    );
  }

  const price = formatListingPrice(listing);
  const onRequest = isPriceOnRequest(listing);
  const specs = listingSpecs(listing);
  const listingUrl = webUrl('buyer', appRoutes.listing(listing));

  const share = () => {
    trackEvent('listing_shared', { listingId: listing.id, meta: { from: 'detail', method: 'native', vertical: 'stone' } });
    trackCta(listing.id, 'share', 'stone');
    void Share.share({ message: `${listing.title} — ${price}\n${listingUrl}?utm_source=app_share` }).catch(() => undefined);
  };
  const openInquiry = () => {
    trackCta(listing.id, 'inquiry', 'stone');
    setInquiryOpen(true);
  };

  return (
    <View style={s.page}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        <MediaCarousel listingId={listing.id} media={listing.media} coverUrl={listing.coverUrl} title={listing.title} />

        <View style={s.body}>
          <View style={s.titleBlock}>
            {listing.refNumber ? <Text variant="overline">{listing.refNumber}</Text> : null}
            <Text variant="title">{listing.title}</Text>
            <PriceText size="lg" onRequest={onRequest} numberOfLines={2}>
              {price}
            </PriceText>
            <View style={s.metaRow}>
              <Icon name="location-outline" size={15} color="muted" />
              <Text color="muted">{listing.city}</Text>
              <Text color="subtle">·</Text>
              <Text color="muted">Listed {timeAgo(listing.createdAt)}</Text>
            </View>
          </View>

          <Card style={s.sellerCard}>
            <View style={s.sellerIcon}>
              <Icon name="shield-checkmark" size={22} color="brand" />
            </View>
            <View style={s.sellerText}>
              <Text variant="bodyStrong">{listing.seller?.label ?? 'Verified seller'}</Text>
              <Text variant="caption">StoneMarket checks every seller and handles your inquiry from first message to delivery.</Text>
            </View>
          </Card>

          {listing.applications?.length ? (
            <View style={s.block}>
              <Text variant="heading">Good for</Text>
              <View style={s.tags}>
                {listing.applications.map((a) => (
                  <Badge key={a} label={applicationLabel(a)} tone="neutral" />
                ))}
              </View>
            </View>
          ) : null}

          <View style={s.block}>
            <Text variant="heading">Specifications</Text>
            <Card padded={false}>
              {specs.map(([label, value], i) => (
                <View key={label}>
                  {i > 0 ? <Divider /> : null}
                  <View style={s.specRow} accessible accessibilityLabel={`${label}: ${value}`}>
                    <Text color="muted" style={s.specLabel}>
                      {label}
                    </Text>
                    <Text variant="bodyStrong" style={s.specValue}>
                      {value}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          </View>

          {listing.description ? (
            <View style={s.block}>
              <Text variant="heading">Description</Text>
              <Text>{listing.description}</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View style={[s.overlayBar, { top: insets.top + 8 }]}>
        {backButton}
        <View style={s.overlayActions}>
          <SaveButton listing={listing} variant="overlay" savedHint={listing.saved} />
          <IconButton icon="share-social-outline" accessibilityLabel="Share this listing" variant="overlay" onPress={share} />
        </View>
      </View>

      <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={s.footerPrice}>
          <Text variant="caption">{onRequest ? 'Ask for today’s rate' : 'Price'}</Text>
          <PriceText size="md" onRequest={onRequest}>
            {price}
          </PriceText>
        </View>
        {team.whatsappNumber ? (
          <IconButton
            icon="logo-whatsapp"
            accessibilityLabel="Ask StoneMarket on WhatsApp"
            variant="tinted"
            onPress={() => team.openWhatsApp(`${listingWhatsAppText(listing)}\n${listingUrl}`, { id: listing.id, vertical: 'stone' })}
          />
        ) : null}
        <Button label="Send message" icon="send" fullWidth={false} style={s.footerButton} onPress={openInquiry} />
      </View>

      <InquirySheet visible={inquiryOpen} listing={listing} onClose={() => setInquiryOpen(false)} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  page: { flex: 1, backgroundColor: t.colors.page },
  scroll: { paddingBottom: t.spacing.xxxl },
  plainBar: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm },
  overlayBar: {
    position: 'absolute',
    left: t.layout.screenPadding,
    right: t.layout.screenPadding,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  overlayActions: { flexDirection: 'row', gap: t.spacing.sm },
  body: { padding: t.layout.screenPadding, gap: t.spacing.xl },
  gapTop: { marginTop: t.spacing.md },
  titleBlock: { gap: t.spacing.xs + 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  sellerCard: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
  sellerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  sellerText: { flex: 1, gap: 2 },
  block: { gap: t.spacing.md },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  specRow: { flexDirection: 'row', gap: t.spacing.lg, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  specLabel: { width: 124 },
  specValue: { flex: 1 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.layout.screenPadding,
    paddingTop: t.spacing.md,
    borderTopWidth: 1,
    borderTopColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  footerPrice: { flex: 1, gap: 1 },
  footerButton: { alignSelf: 'center', minWidth: 150 },
}));
