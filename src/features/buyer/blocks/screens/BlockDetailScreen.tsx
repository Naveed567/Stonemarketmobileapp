import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, Share, View } from 'react-native';

import { isApiError } from '@/api';
import { Section, SellerNote, SpecTable, StackHeader, VerticalGate, useTeamContact } from '@/features/buyer/kit';
import { DetailFooter, DetailShell } from '@/features/buyer/machinery/common/DetailShell';
import { hasVideo, toListingMedia } from '@/features/buyer/machinery/common/media';
import { SectionCard } from '@/features/buyer/machinery/common/SectionCard';
import { idFromSlug } from '@/features/buyer/machinery/common/slug';
import { recordSectionView } from '@/features/buyer/machinery/common/views';
import { trackCta, trackEvent } from '@/lib/analytics';
import { href, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useMode } from '@/session';
import { makeStyles } from '@/theme';
import { Badge, Card, EmptyState, Icon, PriceText, Screen, Text } from '@/ui';

import { useBlock } from '../api';
import { BlockQuoteSheet } from '../components/BlockQuoteSheet';
import {
  blockDealNote,
  blockDirectionLabel,
  blockKind,
  blockOrigin,
  blockPrice,
  blockPriceOnRequest,
  blockSellerLabel,
  blockShareText,
  blockSlug,
  blockSpecs,
  blockStockLine,
  blockWhatsAppText,
} from '../model';
import type { PublicBlock } from '../types';

/** /blocks/[slug] — "<title>-<country>-<id>" (or a bare id) is the lot. */
export function BlockDetailScreen() {
  const params = useLocalSearchParams<{ slug?: string | string[] }>();
  const id = idFromSlug(params.slug);
  return <VerticalGate vertical="blocks">{id ? <BlockDetailView key={id} id={id} /> : <BlockNotFound />}</VerticalGate>;
}

function BlockNotFound() {
  const router = useRouter();
  return (
    <Screen header={<StackHeader fallback={appRoutes.blocks()} />}>
      <EmptyState
        icon="cube-outline"
        title="We could not find that page"
        message="The link may be old. All the block lots are one tap away."
        actionLabel="Browse blocks"
        onAction={() => router.replace(href(appRoutes.blocks()))}
      />
    </Screen>
  );
}

/**
 * One block lot: media (the block-face video first), price as quoted (USD or
 * PKR, never converted), the quarry country — always shown for blocks — the
 * spec sheet and the related rows. The seller is "Verified seller — <place>"
 * and nothing more; "Request quote" and WhatsApp both go to the StoneMarket desk.
 */
function BlockDetailView({ id }: { id: string }) {
  const s = useStyles();
  const router = useRouter();
  const mode = useMode();
  const team = useTeamContact();
  const query = useBlock(id);
  const lot = query.data?.listing;
  const [quoteOpen, setQuoteOpen] = useState(false);

  // One view per open, buyers only (a seller looking around is not an audience).
  const lotId = lot?.id;
  useEffect(() => {
    if (lotId && mode === 'buyer') recordSectionView('blocks', lotId);
  }, [lotId, mode]);

  const { refetch } = query;
  const shell = {
    refetch: () => refetch(),
    retrying: query.isRefetching,
    fallback: appRoutes.blocks(),
    missingTitle: 'This block lot is no longer available',
    missingMessage: 'It may have been sold or removed by the seller.',
    browseLabel: 'Browse blocks',
    onBrowse: () => router.replace(href(appRoutes.blocks())),
  };

  if (!lot) {
    const gone = query.isError && isApiError(query.error) && query.error.isNotFound;
    return <DetailShell {...shell} state={gone ? 'missing' : query.isError ? 'error' : 'loading'} error={query.error} />;
  }

  const price = blockPrice(lot);
  const onRequest = blockPriceOnRequest(lot);
  const pageUrl = webUrl('buyer', appRoutes.blocks(blockSlug(lot)));
  const related = query.data?.related;
  const domestic = query.data?.domesticListings ?? 0;

  const share = () => {
    trackEvent('listing_shared', { listingId: lot.id, meta: { from: 'detail', method: 'native', vertical: 'blocks' } });
    trackCta(lot.id, 'share', 'blocks');
    void Share.share({ message: blockShareText(lot, pageUrl) }).catch(() => undefined);
  };
  const openQuote = () => {
    trackCta(lot.id, 'inquiry', 'blocks');
    setQuoteOpen(true);
  };
  const openLot = (other: PublicBlock) => router.push(href(appRoutes.blocks(blockSlug(other))));

  return (
    <>
      <DetailShell
        {...shell}
        state="ready"
        listingId={lot.id}
        title={lot.title}
        media={toListingMedia(lot.media)}
        coverUrl={lot.coverUrl}
        onShare={share}
        footer={
          <DetailFooter
            caption={onRequest ? 'Ask for the price' : blockStockLine(lot)}
            price={price}
            priceOnRequest={onRequest}
            ctaLabel="Request quote"
            onCta={openQuote}
            onWhatsApp={team.whatsappNumber ? () => team.openWhatsApp(`${blockWhatsAppText(lot)}\n${pageUrl}`, { id: lot.id, vertical: 'blocks' }) : undefined}
          />
        }
      >
        <View style={s.titleBlock}>
          <View style={s.badges}>
            <Badge label={blockKind(lot)} tone="brand" icon="cube-outline" />
            <Badge label={blockDirectionLabel(lot)} tone="neutral" />
          </View>
          <Text variant="title">{lot.title}</Text>
          <PriceText size="lg" onRequest={onRequest} numberOfLines={2}>
            {price}
          </PriceText>
          <View style={s.metaRow}>
            <Icon name="location-outline" size={15} color="muted" />
            <Text color="muted">{blockOrigin(lot)}</Text>
            <Text color="subtle">·</Text>
            <Text color="muted">{blockStockLine(lot)}</Text>
          </View>
        </View>

        <SellerNote label={blockSellerLabel(lot)} note="StoneMarket checks every seller and handles your request — availability, negotiation and delivery." />

        {lot.description ? <Text>{lot.description}</Text> : null}

        <Section title="Specifications">
          <SpecTable rows={blockSpecs(lot)} />
        </Section>

        {domestic > 0 ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${lot.stoneName} from sellers in Pakistan`}
            hitSlop={8}
            onPress={() => router.push(href(appRoutes.search({ q: lot.stoneName })))}
            style={s.crossLink}
          >
            <Text variant="label" color="brand">
              {lot.stoneName} from sellers in Pakistan
            </Text>
            <Icon name="arrow-forward" size={15} color="brand" />
          </Pressable>
        ) : null}

        <Card style={s.notes}>
          <Text variant="caption">{blockDealNote(lot)}</Text>
        </Card>

        <RelatedRow title="More from this seller" lots={related?.fromSeller ?? []} onOpen={openLot} />
        <RelatedRow title="Similar blocks" lots={related?.similar ?? []} onOpen={openLot} />
      </DetailShell>

      <BlockQuoteSheet visible={quoteOpen} lot={lot} onClose={() => setQuoteOpen(false)} />
    </>
  );
}

function RelatedRow({ title, lots, onOpen }: { title: string; lots: readonly PublicBlock[]; onOpen: (lot: PublicBlock) => void }) {
  const s = useStyles();
  if (!lots.length) return null;
  return (
    <Section title={title}>
      <FlatList
        data={lots as PublicBlock[]}
        horizontal
        keyExtractor={(m) => m.id}
        showsHorizontalScrollIndicator={false}
        style={s.relatedBleed}
        contentContainerStyle={s.relatedList}
        renderItem={({ item }) => (
          <View style={s.relatedCell}>
            <SectionCard
              id={item.id}
              coverUrl={item.coverUrl}
              video={hasVideo(item.media)}
              badge={blockKind(item)}
              title={item.title}
              lines={[blockStockLine(item)]}
              price={blockPrice(item)}
              priceOnRequest={blockPriceOnRequest(item)}
              place={blockOrigin(item)}
              onPress={() => onOpen(item)}
            />
          </View>
        )}
      />
    </Section>
  );
}

const useStyles = makeStyles((t) => ({
  titleBlock: { gap: t.spacing.xs + 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  crossLink: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', minHeight: 44 },
  notes: { gap: t.spacing.sm },
  relatedBleed: { marginHorizontal: -t.layout.screenPadding },
  relatedList: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.md },
  relatedCell: { width: 168 },
}));
