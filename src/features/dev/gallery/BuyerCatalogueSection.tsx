import { useState } from 'react';
import { View } from 'react-native';

import { catalogTree, type CatalogTreeNode } from '@shared/catalog-schema';
import { formatMachineryPrice } from '@shared/machinery-schema';

import { CategoryTiles } from '@/features/buyer/catalogue/components/CategoryTiles';
import { Faq } from '@/features/buyer/catalogue/components/Faq';
import { PriceByCity } from '@/features/buyer/catalogue/components/PriceByCity';
import { SectionItemCard } from '@/features/buyer/catalogue/components/SectionItemCard';
import { StoneGone } from '@/features/buyer/catalogue/components/StoneGone';
import { StoneTile } from '@/features/buyer/catalogue/components/StoneTile';
import { VideoStrip } from '@/features/buyer/catalogue/components/VideoStrip';
import { Crumbs, LinkChips, PageIntro, PageSkeleton, TextLink } from '@/features/buyer/catalogue/components/bits';
import type { SectionFeedItem } from '@/features/buyer/catalogue/types';
import { LeadView } from '@/features/buyer/machinery/common/LeadView';
import { SectionCard, SectionCardSkeleton } from '@/features/buyer/machinery/common/SectionCard';
import { CheckRow, ChoiceGroup, FilterBar, HowItWorks, LandingIntro, NoMatches, SectionEmpty } from '@/features/buyer/machinery/common/parts';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Button, Card, Chip, showToast } from '@/ui';

import { Block, Demo, Pair, Preview } from './parts';
import { SAMPLE_LISTING } from './samples';

const TILE_COUNTS = [296, 41, 0, 7];
const TILES: CatalogTreeNode[] = catalogTree()
  .slice(0, TILE_COUNTS.length)
  .map((node, i) => ({ ...node, count: TILE_COUNTS[i] }));

const MACHINE: SectionFeedItem = { id: 'm1', path: '/machinery/bridge-saw-m1', title: 'Bridge saw', condition: 'used', year: 2019, location: 'Lahore', priceAmount: 2450000, currency: 'PKR' };
const PIECE: SectionFeedItem = { id: 'f1', path: '/furniture/onyx-centre-table-karachi-f1', title: 'Onyx centre table', city: 'Karachi', priceType: 'on_request', priceAmount: null };
const PROVIDER: SectionFeedItem = {
  id: 'p1',
  path: '/services/sample-stone-works-lahore-p1',
  displayName: 'Sample Stone Works',
  serviceType: 'fixing_installation',
  cities: ['Lahore', 'Faisalabad'],
  rateLabel: 'PKR 60–90 per sq ft',
  verified: true,
  ratingAvg: 4.6,
  ratingCount: 18,
};

const FAQ = [
  { q: 'Who do I pay?', a: 'StoneMarket. You never pay a seller directly — see [how it works](/how-it-works).' },
  { q: 'Can I see the stone before paying?', a: 'Yes. Your advisor arranges a video call of the exact lot, or a visit.' },
  { q: 'Is delivery included?', a: 'Delivery is arranged by StoneMarket and quoted with your inquiry.' },
];

const CONDITIONS = [
  { value: 'new', label: 'New', count: 12 },
  { value: 'used', label: 'Used', count: 31 },
] as const;

const pressed = (what: string) => () => showToast({ message: `${what} pressed` });

/** Catalogue pieces (`features/buyer/catalogue/components`) and the machinery / blocks / supplies commons (`features/buyer/machinery/common`). */
export function BuyerCatalogueSection() {
  const s = useStyles();
  const [gone, setGone] = useState(false);
  const [condition, setCondition] = useState<(typeof CONDITIONS)[number]['value'] | null>('used');
  const [video, setVideo] = useState(true);

  return (
    <>
      <Block title="Buyer catalogue">
        <Demo name="Crumbs · PageIntro · TextLink">
          <Crumbs crumbs={[{ label: 'Home', path: appRoutes.buyerHome }, { label: 'Rate list', path: appRoutes.rateList }, { label: 'Marble' }]} />
          <PageIntro title="Marble prices in Pakistan">Live rates from verified sellers, per square foot, updated as listings change.</PageIntro>
          <TextLink label="See all marble prices in Pakistan" onPress={pressed('Link')} />
        </Demo>

        <Demo name="CategoryTiles" note="Tiles open their category (they navigate).">
          <CategoryTiles nodes={TILES} />
        </Demo>

        <Demo name="StoneTile">
          <StoneTile stone={{ slug: 'ziarat-white', name: 'Ziarat White', count: 24, range: { min: 380, max: 650 } }} onPress={pressed('Stone')} />
          <StoneTile stone={{ slug: 'black-granite', name: 'Black Granite', count: 1, range: null }} onPress={pressed('Stone')} />
        </Demo>

        <Demo name="PriceByCity">
          <PriceByCity
            stoneName="Ziarat White"
            rows={[
              { city: 'Lahore', count: 12, min: 380, max: 620 },
              { city: 'Rawalpindi', count: 9, min: 450, max: 450 },
              { city: 'Karachi', count: 3, min: null, max: null },
            ]}
            onOpenCity={(city) => showToast({ message: `${city} pressed` })}
          />
        </Demo>

        <Demo name="Faq">
          <Faq items={FAQ} onLink={(path) => showToast({ message: `Link to ${path}` })} />
        </Demo>

        <Demo name="LinkChips" note="Chips open a screen (they navigate).">
          <LinkChips
            links={[
              { key: 'lahore', label: 'Lahore', count: 12, path: appRoutes.search() },
              { key: 'karachi', label: 'Karachi', count: 3, path: appRoutes.search() },
              { key: 'all', label: 'All cities', path: appRoutes.search() },
            ]}
          />
        </Demo>

        <Demo name="SectionItemCard" note="Machinery and furniture as grid cards; a service provider as a row.">
          <Pair left={<SectionItemCard vertical="machinery" item={MACHINE} onPress={pressed('Machine')} />} right={<SectionItemCard vertical="furniture" item={PIECE} onPress={pressed('Piece')} />} />
          <SectionItemCard vertical="services" item={PROVIDER} onPress={pressed('Provider')} />
        </Demo>

        <Demo name="VideoStrip" note="Posters are the listing covers (none in the samples).">
          <VideoStrip listings={[SAMPLE_LISTING, { ...SAMPLE_LISTING, id: '000000000000000000000001', city: 'Lahore' }]} onPress={pressed('Video')} />
        </Demo>

        <Demo name="PageSkeleton">
          <PageSkeleton />
        </Demo>

        <Demo name="StoneGone" note="A whole screen — opens in a preview.">
          <Button label="Stone gone" size="sm" variant="secondary" fullWidth={false} onPress={() => setGone(true)} />
        </Demo>
      </Block>

      <Block title="Machinery · blocks · supplies commons">
        <Demo name="LandingIntro">
          <LandingIntro icon="construct-outline" overline="Machinery" title="Stone machinery for sale" text="New and used cutters, polishers and bridge saws from verified sellers." assurance="Every deal goes through StoneMarket" />
        </Demo>

        <Demo name="FilterBar">
          <FilterBar activeCount={2} onOpen={pressed('Filters')} onClear={pressed('Clear')}>
            <Chip label="Used" selected onPress={pressed('Chip')} />
            <Chip label="Lahore" selected onPress={pressed('Chip')} />
            <Chip label="With video" onPress={pressed('Chip')} />
          </FilterBar>
        </Demo>

        <Demo name="ChoiceGroup · CheckRow">
          <Card style={s.stack}>
            <ChoiceGroup label="Condition" anyLabel="Any" options={CONDITIONS} value={condition} onChange={setCondition} />
            <CheckRow checked={video} onChange={setVideo} title="With video only" description="Show machines that have a running video." />
          </Card>
        </Demo>

        <Demo name="SectionCard · SectionCardSkeleton">
          <Pair
            left={
              <SectionCard
                id="m1"
                coverUrl={null}
                video
                badge="Bridge saw"
                title="Bridge saw, 2019"
                lines={['Used · 2019', null]}
                price={formatMachineryPrice(2450000, 'PKR')}
                place="Lahore"
                onPress={pressed('Card')}
              />
            }
            right={<SectionCardSkeleton />}
          />
          <SectionCard id="m2" layout="row" coverUrl={null} badge="Polisher" title="Line polisher, 12 heads" lines={['New']} price={formatMachineryPrice(null, 'PKR')} priceOnRequest place="Karachi" onPress={pressed('Card')} />
          <SectionCardSkeleton layout="row" />
        </Demo>

        <Demo name="LeadView" note="A status-only request (machinery inquiry, block quote).">
          <LeadView
            refNumber="Q-1043"
            status="contacted"
            createdAt="2026-01-03T09:00:00.000Z"
            updatedAt="2026-01-03T14:00:00.000Z"
            listing={{ title: 'Bridge saw, 2019', subtitle: 'Used · Lahore', coverUrl: null }}
            onOpenListing={pressed('Listing')}
            details={[
              ['Quantity', 1],
              ['Deliver to', 'Faisalabad'],
              ['Target price', null],
            ]}
            message="Is installation in Lahore included?"
            onWhatsApp={pressed('WhatsApp')}
          />
        </Demo>

        <Demo name="HowItWorks">
          <HowItWorks
            title="How buying machinery works here"
            steps={['Send an inquiry — no account needed.', 'A StoneMarket advisor confirms the machine and the price with the seller.', 'Pay through StoneMarket; delivery is arranged for you.']}
            note="You never deal with the seller directly."
          />
        </Demo>

        <Demo name="SectionEmpty · NoMatches">
          <SectionEmpty what="No machinery is listed yet. Tell us what you need and the StoneMarket team will find it." line="machinery" buyerLabel="Tell us what you need" onBuyer={pressed('Request')} />
          <NoMatches text="No machines match these filters." onClear={pressed('Clear filters')} />
        </Demo>
      </Block>

      <Preview title="StoneGone (its buttons leave the gallery)" visible={gone} onClose={() => setGone(false)}>
        <View style={s.flex}>
          <StoneGone />
        </View>
      </Preview>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  stack: { gap: t.spacing.lg },
}));
