import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import { SUPPLY_CATEGORY_LABELS, SUPPLY_CATEGORY_SLUGS, supplyMoqLabel } from '@shared/supplies-schema';

import { isApiError } from '@/api';
import { Section, SellerNote, SpecTable, useTeamContact } from '@/features/buyer/kit';
import { trackCta, trackEvent } from '@/lib/analytics';
import { href, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useMode } from '@/session';
import { makeStyles } from '@/theme';
import { Badge, Banner, Icon, PriceText, Text } from '@/ui';

import { DetailFooter, DetailShell } from '../../machinery/common/DetailShell';
import { toListingMedia } from '../../machinery/common/media';
import { recordSectionView } from '../../machinery/common/views';
import { useSupply } from '../api';
import { SupplyCard } from '../components/SupplyCard';
import { SupplyInquirySheet } from '../components/SupplyInquirySheet';
import {
  supplyCountryName,
  supplyKind,
  supplyPlaceLabel,
  supplyPrice,
  supplyPriceOnRequest,
  supplyShareText,
  supplySlug,
  supplySpecs,
  supplyStock,
  supplyWhatsAppText,
} from '../model';
import type { PublicSupply } from '../types';

/**
 * One supply item: media (video first), price per unit in the listing's own
 * currency, brand / model / "Made in", stock and minimum order, the spec
 * sheet and the related rows. The seller is "Verified seller — <city>" and
 * nothing more; "Send inquiry" and WhatsApp both go to the StoneMarket desk.
 */
export function SupplyDetailView({ id }: { id: string }) {
  const s = useStyles();
  const router = useRouter();
  const mode = useMode();
  const team = useTeamContact();
  const query = useSupply(id);
  const item = query.data?.listing;
  const [inquiryOpen, setInquiryOpen] = useState(false);

  // One view per open, buyers only (a seller looking around is not an audience).
  const itemId = item?.id;
  useEffect(() => {
    if (itemId && mode === 'buyer') recordSectionView('supplies', itemId);
  }, [itemId, mode]);

  const { refetch } = query;
  const shell = {
    refetch: () => refetch(),
    retrying: query.isRefetching,
    fallback: appRoutes.supplies(),
    missingTitle: 'This item is no longer available',
    missingMessage: 'It may be out of stock or removed by the seller.',
    browseLabel: 'Browse supplies',
    onBrowse: () => router.replace(href(appRoutes.supplies())),
  };

  if (!item) {
    const gone = query.isError && isApiError(query.error) && query.error.isNotFound;
    return <DetailShell {...shell} state={gone ? 'missing' : query.isError ? 'error' : 'loading'} error={query.error} />;
  }

  const price = supplyPrice(item);
  const onRequest = supplyPriceOnRequest(item);
  const moq = supplyMoqLabel(item.moq, item.priceUnit);
  const stock = supplyStock(item);
  const place = supplyPlaceLabel(item);
  const pageUrl = webUrl('buyer', appRoutes.supplies(supplySlug(item)));
  const related = query.data?.related;
  const catLabel = SUPPLY_CATEGORY_LABELS[item.category] ?? 'Supplies';

  const share = () => {
    trackEvent('listing_shared', { listingId: item.id, meta: { from: 'detail', method: 'native', vertical: 'supplies' } });
    trackCta(item.id, 'share', 'supplies');
    void Share.share({ message: supplyShareText(item, pageUrl) }).catch(() => undefined);
  };
  const openInquiry = () => {
    trackCta(item.id, 'inquiry', 'supplies');
    setInquiryOpen(true);
  };
  const openItem = (other: PublicSupply) => router.push(href(appRoutes.supplies(supplySlug(other))));

  return (
    <>
      <DetailShell
        {...shell}
        state="ready"
        listingId={item.id}
        title={item.title}
        media={toListingMedia(item.media)}
        coverUrl={item.coverUrl}
        onShare={share}
        footer={
          <DetailFooter
            caption={[stock, moq].filter(Boolean).join(' · ') || item.title}
            price={price}
            priceOnRequest={onRequest}
            ctaLabel="Send inquiry"
            onCta={openInquiry}
            onWhatsApp={team.whatsappNumber ? () => team.openWhatsApp(supplyWhatsAppText(item, pageUrl), { id: item.id, vertical: 'supplies' }) : undefined}
          />
        }
      >
        <View style={s.titleBlock}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`All ${catLabel}`}
            hitSlop={10}
            onPress={() => router.push(href(appRoutes.supplies(SUPPLY_CATEGORY_SLUGS[item.category])))}
            style={s.crumb}
          >
            <Text variant="overline" color="brand">
              {supplyKind(item)}
            </Text>
            <Icon name="chevron-forward" size={12} color="brand" />
          </Pressable>
          <Text variant="title">{item.title}</Text>
          {item.brand || item.model ? (
            <Text variant="bodyStrong">
              {[item.brand, item.model ? `Model ${item.model}` : null].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          <PriceText size="lg" onRequest={onRequest} numberOfLines={2}>
            {price}
          </PriceText>
          <View style={s.badges}>
            {item.madeIn ? <Badge label={`Made in ${supplyCountryName(item.madeIn)}`} tone="neutral" icon="business-outline" /> : null}
            {stock ? <Badge label={stock} tone={item.stockStatus === 'in_stock' ? 'success' : 'neutral'} icon="cube-outline" /> : null}
          </View>
          {place || moq ? (
            <View style={s.metaRow}>
              {place ? (
                <>
                  <Icon name="location-outline" size={15} color="muted" />
                  <Text color="muted">{place}</Text>
                </>
              ) : null}
              {place && moq ? <Text color="subtle">·</Text> : null}
              {moq ? <Text color="muted">{moq}</Text> : null}
            </View>
          ) : null}
        </View>

        <SellerNote label={item.seller?.label} />

        {item.description ? <Text>{item.description}</Text> : null}

        <Section title="Specifications">
          <SpecTable rows={supplySpecs(item)} />
        </Section>

        <Banner
          tone="info"
          icon="shield-checkmark-outline"
          message="Every inquiry goes to StoneMarket: we confirm today's price, stock and delivery with the seller and call you back — you never deal with the seller directly."
        />

        <RelatedList title="More from this seller" items={related?.fromSeller ?? []} onOpen={openItem} />
        <RelatedList title={`More ${catLabel.toLowerCase()}`} items={related?.similar ?? []} onOpen={openItem} />
      </DetailShell>

      <SupplyInquirySheet visible={inquiryOpen} item={item} onClose={() => setInquiryOpen(false)} />
    </>
  );
}

/** Up to four related rows (the API sends at most four of each). */
function RelatedList({ title, items, onOpen }: { title: string; items: readonly PublicSupply[]; onOpen: (item: PublicSupply) => void }) {
  const s = useStyles();
  if (!items.length) return null;
  return (
    <Section title={title}>
      <View style={s.related}>
        {items.map((x) => (
          <SupplyCard key={x.id} item={x} onPress={() => onOpen(x)} />
        ))}
      </View>
    </Section>
  );
}

const useStyles = makeStyles((t) => ({
  titleBlock: { gap: t.spacing.xs + 2 },
  crumb: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', minHeight: 24 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  related: { gap: t.spacing.md },
}));
