import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, Share, View } from 'react-native';

import { MACHINERY_CATEGORY_LABELS } from '@shared/machinery-schema';

import { isApiError } from '@/api';
import { Section, SellerNote, SpecTable, useTeamContact } from '@/features/buyer/kit';
import { trackCta, trackEvent } from '@/lib/analytics';
import { href, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useMode } from '@/session';
import { makeStyles } from '@/theme';
import { Badge, Card, Icon, PriceText, Text } from '@/ui';

import { useMachinery } from '../api';
import { machinerySlug } from '../browse';
import { DetailFooter, DetailShell } from '../common/DetailShell';
import { hasVideo, toListingMedia } from '../common/media';
import { SectionCard } from '../common/SectionCard';
import { recordSectionView } from '../common/views';
import { MachineryInquirySheet } from '../components/MachineryInquirySheet';
import {
  isInternational,
  machineryConditionLine,
  machineryKind,
  machineryPlace,
  machineryPrice,
  machineryPriceOnRequest,
  machinerySellerLabel,
  machineryShareText,
  machinerySpecs,
  machineryWhatsAppText,
} from '../format';
import type { PublicMachinery } from '../types';

/**
 * One machine: media (video first), price in the listing's own currency,
 * where it is, the spec sheet and the related rows. The seller is "Verified
 * seller — <city>" and nothing more; "Send message" and WhatsApp both go to
 * the StoneMarket desk.
 */
export function MachineryDetailView({ id }: { id: string }) {
  const s = useStyles();
  const router = useRouter();
  const mode = useMode();
  const team = useTeamContact();
  const query = useMachinery(id);
  const machine = query.data?.listing;
  const [inquiryOpen, setInquiryOpen] = useState(false);

  // One view per open, buyers only (a seller looking around is not an audience).
  const machineId = machine?.id;
  useEffect(() => {
    if (machineId && mode === 'buyer') recordSectionView('machinery', machineId);
  }, [machineId, mode]);

  const { refetch } = query;
  const shell = {
    refetch: () => refetch(),
    retrying: query.isRefetching,
    fallback: appRoutes.machinery(),
    missingTitle: 'This machine is no longer available',
    missingMessage: 'It may have been sold or removed by the seller.',
    browseLabel: 'Browse machinery',
    onBrowse: () => router.replace(href(appRoutes.machinery())),
  };

  if (!machine) {
    const gone = query.isError && isApiError(query.error) && query.error.isNotFound;
    return <DetailShell {...shell} state={gone ? 'missing' : query.isError ? 'error' : 'loading'} error={query.error} />;
  }

  const price = machineryPrice(machine);
  const onRequest = machineryPriceOnRequest(machine);
  const pageUrl = webUrl('buyer', appRoutes.machinery(machinerySlug(machine)));
  const related = query.data?.related;

  const share = () => {
    trackEvent('listing_shared', { listingId: machine.id, meta: { from: 'detail', method: 'native', vertical: 'machinery' } });
    trackCta(machine.id, 'share', 'machinery');
    void Share.share({ message: machineryShareText(machine, pageUrl) }).catch(() => undefined);
  };
  const openInquiry = () => {
    trackCta(machine.id, 'inquiry', 'machinery');
    setInquiryOpen(true);
  };
  const openMachine = (other: PublicMachinery) => router.push(href(appRoutes.machinery(machinerySlug(other))));

  return (
    <>
      <DetailShell
        {...shell}
        state="ready"
        listingId={machine.id}
        title={machine.title}
        media={toListingMedia(machine.media)}
        coverUrl={machine.coverUrl}
        onShare={share}
        footer={
          <DetailFooter
            caption={onRequest ? 'Ask for the price' : machineryConditionLine(machine)}
            price={price}
            priceOnRequest={onRequest}
            ctaLabel="Send message"
            onCta={openInquiry}
            onWhatsApp={team.whatsappNumber ? () => team.openWhatsApp(`${machineryWhatsAppText(machine)}\n${pageUrl}`, { id: machine.id, vertical: 'machinery' }) : undefined}
          />
        }
      >
        <View style={s.titleBlock}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`All ${MACHINERY_CATEGORY_LABELS[machine.category] ?? 'machinery'}`}
            hitSlop={10}
            onPress={() => router.push(href(appRoutes.machinery(machine.category)))}
            style={s.crumb}
          >
            <Text variant="overline" color="brand">
              {machineryKind(machine)}
            </Text>
            <Icon name="chevron-forward" size={12} color="brand" />
          </Pressable>
          <Text variant="title">{machine.title}</Text>
          <PriceText size="lg" onRequest={onRequest} numberOfLines={2}>
            {price}
          </PriceText>
          <View style={s.metaRow}>
            <Icon name="location-outline" size={15} color="muted" />
            <Text color="muted">{machineryPlace(machine)}</Text>
            <Text color="subtle">·</Text>
            <Text color="muted">{machineryConditionLine(machine)}</Text>
          </View>
          {isInternational(machine) ? <Badge label="Ships to Pakistan" tone="neutral" icon="boat-outline" style={s.badge} /> : null}
        </View>

        <SellerNote label={machinerySellerLabel(machine)} note="StoneMarket checks every seller and handles your inquiry — inspection, negotiation and delivery." />

        {machine.description ? <Text>{machine.description}</Text> : null}

        <Section title="Specifications">
          <SpecTable rows={machinerySpecs(machine)} />
        </Section>

        <Card style={s.notes}>
          {machine.condition === 'used' ? (
            <Text variant="caption">
              <Text variant="label">Inspection available on request</Text> — StoneMarket arranges a visit to see the machine running before you commit.
            </Text>
          ) : null}
          <Text variant="caption">Machinery is sold as-seen by the seller. StoneMarket introduces you and arranges the visit; price, pickup and payment are agreed through StoneMarket.</Text>
        </Card>

        <RelatedRow title="More from this seller" machines={related?.fromSeller ?? []} onOpen={openMachine} />
        <RelatedRow title="Similar machines" machines={related?.similar ?? []} onOpen={openMachine} />
      </DetailShell>

      <MachineryInquirySheet visible={inquiryOpen} machine={machine} onClose={() => setInquiryOpen(false)} />
    </>
  );
}

function RelatedRow({ title, machines, onOpen }: { title: string; machines: readonly PublicMachinery[]; onOpen: (machine: PublicMachinery) => void }) {
  const s = useStyles();
  if (!machines.length) return null;
  return (
    <Section title={title}>
      <FlatList
        data={machines as PublicMachinery[]}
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
              badge={machineryKind(item)}
              title={item.title}
              lines={[machineryConditionLine(item)]}
              price={machineryPrice(item)}
              priceOnRequest={machineryPriceOnRequest(item)}
              place={machineryPlace(item)}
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
  crumb: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', minHeight: 24 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  badge: { alignSelf: 'flex-start', marginTop: 2 },
  notes: { gap: t.spacing.sm },
  relatedBleed: { marginHorizontal: -t.layout.screenPadding },
  relatedList: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.md },
  relatedCell: { width: 168 },
}));
