import { useState } from 'react';
import { View } from 'react-native';

import { formatListingPrice } from '@/features/listings/format';
import {
  ActionSheet,
  CheckRow,
  ChoiceChips,
  FormSkeleton,
  ItemCard,
  KeyValue,
  LISTING_TABS,
  ListSkeleton,
  MultiChips,
  Section,
  StackHeader,
  StatTile,
  SwitchRow,
  TabChips,
  Thread,
  Timeline,
  formatCount,
  formatMoney,
  listingStatusMeta,
  type ListingTabKey,
  type ThreadMessage,
} from '@/features/seller/kit';
import { makeStyles } from '@/theme';
import { Button, Card, IconButton, showToast } from '@/ui';

import { Block, Demo } from './parts';
import { SAMPLE_LISTING } from './samples';

const FINISHES = [
  { value: 'polished', label: 'Polished' },
  { value: 'honed', label: 'Honed' },
  { value: 'unpolished', label: 'Unpolished' },
] as const;
type Finish = (typeof FINISHES)[number]['value'];

const CITIES = ['Lahore', 'Rawalpindi', 'Karachi', 'Peshawar'].map((c) => ({ value: c, label: c }));

const TAB_COUNTS: Record<ListingTabKey, number> = { all: 14, active: 8, review: 2, draft: 3, rejected: 1, closed: 0 };

/** The buyer is only ever "Buyer" in a seller thread — never a name or a number. */
const MESSAGES: ThreadMessage[] = [
  { id: 't1', sender: 'admin', body: 'A buyer in Islamabad needs 800 sq ft in 18 mm. Can you confirm stock and rate?', createdAt: '2026-01-04T10:00:00.000Z' },
  { id: 't2', sender: 'seller', body: 'Yes, 1,200 sq ft ready. Rs 450/sq ft ex-factory.', createdAt: '2026-01-04T10:25:00.000Z' },
  { id: 't3', sender: 'buyer', body: 'Can I see the slabs on video tomorrow?', createdAt: '2026-01-05T09:30:00.000Z' },
];

const pressed = (what: string) => () => showToast({ message: `${what} pressed` });

/** Seller kit (`features/seller/kit`). `LineGate` and `QueryView` are not here: the first loads the seller, the second only wraps a query. */
export function SellerKitSection() {
  const s = useStyles();
  const [finish, setFinish] = useState<Finish | null>('polished');
  const [cities, setCities] = useState<string[]>(['Lahore']);
  const [agreed, setAgreed] = useState(false);
  const [negotiable, setNegotiable] = useState(true);
  const [tab, setTab] = useState<ListingTabKey>('all');
  const [sheet, setSheet] = useState(false);
  const [messages, setMessages] = useState(MESSAGES);
  const price = formatListingPrice(SAMPLE_LISTING);

  return (
    <>
      <Block title="Seller kit">
        <Demo name="StackHeader (seller)">
          <Card padded={false}>
            <StackHeader title="Edit listing" subtitle="SM-1000 · Active" onBack={pressed('Back')} right={<IconButton icon="ellipsis-vertical" accessibilityLabel="Options" onPress={() => setSheet(true)} />} />
          </Card>
        </Demo>

        <Demo name="Section · KeyValue">
          <Section title="Order" hint="What StoneMarket confirmed with the buyer." right={<Button label="Edit" size="sm" variant="ghost" fullWidth={false} onPress={pressed('Edit')} />}>
            <KeyValue label="Stone" value="Ziarat White Marble" strong />
            <KeyValue label="Quantity" value={`${formatCount(800)} sq ft`} />
            <KeyValue label="Your payout" value={formatMoney(342000)} />
            <KeyValue label="Hidden when empty" value={null} />
          </Section>
        </Demo>

        <Demo name="ChoiceChips · MultiChips · CheckRow · SwitchRow">
          <Section title="Form controls">
            <ChoiceChips label="Finish" optional clearable options={FINISHES} value={finish} onChange={setFinish} />
            <MultiChips label="Delivery cities" hint="Up to 3." max={3} options={CITIES} value={cities} onChange={setCities} error={cities.length ? null : 'Choose at least one city'} />
            <CheckRow label="I accept the machinery terms" description="Every deal goes through StoneMarket." checked={agreed} onChange={setAgreed} />
            <SwitchRow label="Price is negotiable" description="Buyers see “negotiable” next to the price." value={negotiable} onChange={setNegotiable} />
          </Section>
        </Demo>

        <Demo name="TabChips">
          <TabChips tabs={LISTING_TABS.map((t) => ({ key: t.key, label: t.label, count: TAB_COUNTS[t.key] }))} value={tab} onChange={setTab} />
        </Demo>

        <Demo name="ItemCard">
          <ItemCard
            title={SAMPLE_LISTING.title}
            subtitle="SM-1000 · Rawalpindi · Marble"
            price={price}
            status={listingStatusMeta('active')}
            stats={{ views: 1240, inquiries: 7 }}
            onPress={pressed('Row')}
            onMenu={() => setSheet(true)}
          />
          <ItemCard
            title="Black Granite slab"
            subtitle="SM-1001 · Lahore · Granite"
            price="Price on request"
            status={listingStatusMeta('rejected')}
            note="The video does not show the slab clearly. Record it again in daylight."
            noteTone="danger"
            onPress={pressed('Row')}
          />
          <ItemCard title="Bridge saw, 2019" subtitle="Draft · Machinery" placeholderIcon="construct-outline" status={listingStatusMeta('draft')} stats={{ views: 0, inquiries: 1 }} />
        </Demo>

        <Demo name="StatTile">
          <View style={s.tiles}>
            <StatTile label="Views" value={formatCount(1240)} change={12} icon="eye-outline" onPress={pressed('Tile')} />
            <StatTile label="Inquiries" value="7" change={-25} icon="chatbubble-outline" />
            <StatTile label="Orders" value="2" change={0} icon="cube-outline" />
          </View>
        </Demo>

        <Demo name="ActionSheet">
          <Button label="Open row actions" variant="secondary" onPress={() => setSheet(true)} />
        </Demo>

        <Demo name="Thread" note="Bubbles + composer; the parent screen scrolls.">
          <Card>
            <Thread
              messages={messages}
              me="seller"
              onSend={(body) => {
                setMessages((list) => [...list, { id: `local-${list.length}`, sender: 'seller', body, createdAt: '2026-01-05T10:00:00.000Z' }]);
                return Promise.resolve();
              }}
            />
          </Card>
          <Card>
            <Thread messages={MESSAGES.slice(0, 1)} me="seller" closedReason="This inquiry is closed." />
          </Card>
        </Demo>

        <Demo name="Timeline">
          <Card>
            <Timeline
              entries={[
                { key: 'delivered', title: 'Delivered', note: 'The buyer confirmed the delivery.', at: '2026-01-06T15:00:00.000Z' },
                { key: 'sent', title: 'Sent to you', note: 'Prepare 800 sq ft for pickup.', at: '2026-01-04T11:00:00.000Z' },
                { key: 'confirmed', title: 'Order confirmed', at: '2026-01-03T09:00:00.000Z' },
              ]}
            />
          </Card>
        </Demo>

        <Demo name="ListSkeleton · FormSkeleton">
          <ListSkeleton rows={2} />
          <FormSkeleton />
        </Demo>
      </Block>

      <ActionSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title={SAMPLE_LISTING.title}
        description={`SM-1000 · ${price}`}
        actions={[
          { key: 'edit', label: 'Edit', icon: 'create-outline', onPress: pressed('Edit') },
          { key: 'share', label: 'Share link', subtitle: 'The public page on StoneMarket', icon: 'share-social-outline', onPress: pressed('Share') },
          { key: 'sold', label: 'Mark as sold', icon: 'checkmark-done-outline', disabled: true, onPress: pressed('Sold') },
          { key: 'delete', label: 'Delete', icon: 'trash-outline', tone: 'danger', onPress: pressed('Delete') },
        ]}
      />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  tiles: { flexDirection: 'row', gap: t.spacing.sm },
}));
