import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, Share, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { FURNITURE_CATEGORY_LABELS, FURNITURE_CATEGORY_SINGULAR, FURNITURE_CATEGORY_SLUGS } from '@shared/furniture-schema';

import { isApiError } from '@/api';
import { useMobileConfig, useVisibleVerticals } from '@/config/hooks';
import { Section, SellerNote, SpecTable, useGoBack, useTeamContact } from '@/features/buyer/kit';
import { MediaCarousel } from '@/features/listings/components/MediaCarousel';
import { trackCta, trackEvent } from '@/lib/analytics';
import { href, openWeb, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useMode } from '@/session';
import { makeStyles } from '@/theme';
import { Badge, Button, Card, EmptyState, ErrorState, Icon, IconButton, PriceText, Skeleton, Text } from '@/ui';

import { useFurniturePiece } from '../api';
import { FurnitureCard } from '../components/FurnitureCard';
import { FurnitureInquirySheet } from '../components/FurnitureInquirySheet';
import { furniturePrice, furnitureSpecs, isPriceOnRequest, pieceSlug, shareMessage, stockLine, toListingMedia, whatsappText } from '../model';
import type { PublicFurniture } from '../types';
import { recordSectionView } from '../view';

/**
 * One furniture piece: media (video first), price per piece, availability,
 * the trust strip with the furniture note, the spec sheet and the related
 * rows. The seller is "Verified seller — <city>" and nothing more; "Send
 * message" and WhatsApp both go to the StoneMarket desk.
 */
export function FurnitureDetailView({ id }: { id: string }) {
  const s = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mode = useMode();
  const team = useTeamContact();
  const { config } = useMobileConfig();
  const visible = useVisibleVerticals();
  const goBack = useGoBack(appRoutes.furniture());
  const query = useFurniturePiece(id);
  const piece = query.data?.listing;
  const [inquiryOpen, setInquiryOpen] = useState(false);

  // One view per open, buyers only (a seller looking around is not an audience).
  const pieceId = piece?.id;
  useEffect(() => {
    if (pieceId && mode === 'buyer') recordSectionView('furniture', pieceId);
  }, [pieceId, mode]);

  if (!piece) {
    const gone = query.isError && isApiError(query.error) && query.error.isNotFound;
    return (
      <SafeAreaView style={s.page}>
        <View style={s.plainBar}>
          <IconButton icon="chevron-back" accessibilityLabel="Back" variant="surface" onPress={goBack} />
        </View>
        {gone ? (
          <EmptyState
            icon="pricetag-outline"
            title="This piece is no longer available"
            message="It may have been sold or removed by the seller."
            actionLabel="Browse furniture & decor"
            onAction={() => router.replace(href(appRoutes.furniture()))}
          />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />
        ) : (
          <View style={s.body}>
            <Skeleton height={300} radius={16} />
            <Skeleton width="75%" height={26} />
            <Skeleton width="45%" height={24} />
            <Skeleton height={120} radius={16} />
            <Skeleton height={200} radius={16} />
          </View>
        )}
      </SafeAreaView>
    );
  }

  const price = furniturePrice(piece);
  const onRequest = isPriceOnRequest(piece);
  const pageUrl = webUrl('buyer', appRoutes.furniture(pieceSlug(piece)));
  const guaranteeUrl = config.urls.guarantee ?? webUrl('buyer', '/guarantee');
  const related = query.data?.related;

  const share = () => {
    trackEvent('listing_shared', { listingId: piece.id, meta: { from: 'detail', method: 'native', vertical: 'furniture' } });
    trackCta(piece.id, 'share', 'furniture');
    void Share.share({ message: shareMessage(piece, pageUrl) }).catch(() => undefined);
  };
  const openInquiry = () => {
    trackCta(piece.id, 'inquiry', 'furniture');
    setInquiryOpen(true);
  };
  const openPiece = (other: PublicFurniture) => router.push(href(appRoutes.furniture(pieceSlug(other))));

  return (
    <View style={s.page}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        <MediaCarousel listingId={piece.id} media={toListingMedia(piece.media)} coverUrl={piece.coverUrl} title={piece.title} />

        <View style={s.body}>
          <View style={s.titleBlock}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`All ${FURNITURE_CATEGORY_LABELS[piece.category] ?? 'decor'}`}
              hitSlop={10}
              onPress={() => router.push(href(appRoutes.furniture(FURNITURE_CATEGORY_SLUGS[piece.category])))}
              style={s.crumb}
            >
              <Text variant="overline" color="brand">
                {FURNITURE_CATEGORY_SINGULAR[piece.category] ?? 'Decor piece'}
              </Text>
              <Icon name="chevron-forward" size={12} color="brand" />
            </Pressable>
            <Text variant="title">{piece.title}</Text>
            <PriceText size="lg" onRequest={onRequest} numberOfLines={2}>
              {price}
            </PriceText>
            <View style={s.metaRow}>
              <Icon name="location-outline" size={15} color="muted" />
              <Text color="muted">{piece.city}</Text>
              <Text color="subtle">·</Text>
              <Text color="muted">{stockLine(piece)}</Text>
            </View>
            {piece.originType === 'imported' ? <Badge label="Imported" tone="neutral" style={s.badge} /> : null}
          </View>

          <SellerNote label={piece.seller?.label} />

          {piece.description ? <Text>{piece.description}</Text> : null}

          <View style={s.trust}>
            <Card onPress={() => void openWeb(guaranteeUrl)} accessibilityLabel="Order through StoneMarket with buyer guarantee. Opens the guarantee page." style={s.trustCard}>
              <Icon name="shield-checkmark" size={22} color="brand" />
              <Text variant="bodyStrong" style={s.flex}>
                Order through StoneMarket with buyer guarantee
              </Text>
              <Icon name="chevron-forward" size={16} color="brand" />
            </Card>
            <Text variant="caption">
              Each piece is cut and finished by hand — veining and tone differ from the video, never the size.{' '}
              <Text variant="caption" color="brand" accessibilityRole="link" onPress={() => void openWeb(guaranteeUrl)}>
                How the 50% advance works
              </Text>
            </Text>
            {visible.services ? (
              <Text variant="caption">
                Need fixing or polishing?{' '}
                <Text variant="caption" color="brand" accessibilityRole="link" onPress={() => router.push(href(appRoutes.services()))}>
                  Book a verified service provider
                </Text>
              </Text>
            ) : null}
          </View>

          <Section title="Specifications">
            <SpecTable rows={furnitureSpecs(piece)} />
          </Section>

          <RelatedRow title="More from this seller" pieces={related?.fromSeller ?? []} onOpen={openPiece} />
          <RelatedRow title={`Similar ${(FURNITURE_CATEGORY_LABELS[piece.category] ?? 'pieces').toLowerCase()}`} pieces={related?.similar ?? []} onOpen={openPiece} />
        </View>
      </ScrollView>

      <View style={[s.overlayBar, { top: insets.top + 8 }]}>
        <IconButton icon="chevron-back" accessibilityLabel="Back" variant="overlay" onPress={goBack} />
        <IconButton icon="share-social-outline" accessibilityLabel="Share this piece" variant="overlay" onPress={share} />
      </View>

      <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={s.footerPrice}>
          <Text variant="caption" numberOfLines={1}>
            {onRequest ? 'Ask for the price' : stockLine(piece)}
          </Text>
          <PriceText size="md" onRequest={onRequest}>
            {price}
          </PriceText>
        </View>
        {team.whatsappNumber ? (
          <IconButton icon="logo-whatsapp" accessibilityLabel="Ask StoneMarket on WhatsApp" variant="tinted" onPress={() => team.openWhatsApp(whatsappText(piece, pageUrl), { id: piece.id, vertical: 'furniture' })} />
        ) : null}
        <Button label="Send message" icon="send" fullWidth={false} style={s.footerButton} onPress={openInquiry} />
      </View>

      <FurnitureInquirySheet visible={inquiryOpen} piece={piece} onClose={() => setInquiryOpen(false)} />
    </View>
  );
}

function RelatedRow({ title, pieces, onOpen }: { title: string; pieces: readonly PublicFurniture[]; onOpen: (piece: PublicFurniture) => void }) {
  const s = useStyles();
  if (!pieces.length) return null;
  return (
    <Section title={title}>
      <FlatList
        data={pieces as PublicFurniture[]}
        horizontal
        keyExtractor={(p) => p.id}
        showsHorizontalScrollIndicator={false}
        style={s.relatedBleed}
        contentContainerStyle={s.relatedList}
        renderItem={({ item }) => (
          <View style={s.relatedCell}>
            <FurnitureCard piece={item} onPress={onOpen} />
          </View>
        )}
      />
    </Section>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: t.colors.page },
  scroll: { paddingBottom: t.spacing.xxxl },
  plainBar: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm },
  overlayBar: { position: 'absolute', left: t.layout.screenPadding, right: t.layout.screenPadding, flexDirection: 'row', justifyContent: 'space-between' },
  body: { padding: t.layout.screenPadding, gap: t.spacing.xl },
  titleBlock: { gap: t.spacing.xs + 2 },
  crumb: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', minHeight: 24 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  badge: { alignSelf: 'flex-start', marginTop: 2 },
  trust: { gap: t.spacing.sm },
  trustCard: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
  relatedBleed: { marginHorizontal: -t.layout.screenPadding },
  relatedList: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.md },
  relatedCell: { width: 168 },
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
