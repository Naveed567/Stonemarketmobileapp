import { useState } from 'react';
import { Image, View } from 'react-native';

import {
  GuestFields,
  NotAvailable,
  PhotoViewer,
  Section,
  SellerNote,
  SpecTable,
  StackHeader,
  ThreadView,
  TrustPoints,
  guestProblems,
  type GuestContact,
  type ThreadMessage,
} from '@/features/buyer/kit';
import { ChipBar } from '@/features/buyer/search/components/ChipBar';
import { RemovableChip } from '@/features/buyer/search/components/RemovableChip';
import { ScopeTabs } from '@/features/buyer/search/components/ScopeTabs';
import type { ActiveChip, Scope } from '@/features/buyer/search/search-model';
import { makeStyles } from '@/theme';
import { Button, Card, IconButton, Text, showToast } from '@/ui';

import { Block, Demo, Preview } from './parts';

/** Bundled images only — the gallery loads nothing from the network. */
const PHOTOS: string[] = [require('@assets/images/icon.png'), require('@assets/images/splash-icon.png')]
  .map((asset: number) => Image.resolveAssetSource(asset)?.uri)
  .filter((uri): uri is string => !!uri);

const THREAD: ThreadMessage[] = [
  { id: 'm1', body: 'Is this lot still available? I need about 800 sq ft.', mine: true, createdAt: '2026-01-04T10:00:00.000Z' },
  { id: 'm2', body: 'Yes — the seller has 1,200 sq ft ready in 18 mm. Shall we arrange a video call of the slabs?', mine: false, author: 'StoneMarket', createdAt: '2026-01-04T10:20:00.000Z' },
  { id: 'm3', body: 'Tomorrow after 4 pm works.', mine: true, createdAt: '2026-01-05T09:30:00.000Z' },
];

const CHIPS: ActiveChip[] = [
  { key: 'city', label: 'Lahore' },
  { key: 'category', label: 'Marble' },
  { key: 'finish', label: 'Polished' },
  { key: 'price', label: 'Rs 300–600/sq ft' },
];

type Open = 'thread' | 'thread-closed' | 'not-available' | 'photos' | null;

/** Buyer kit (`features/buyer/kit`) and the search bar pieces (`features/buyer/search/components`). */
export function BuyerKitSection() {
  const s = useStyles();
  const [open, setOpen] = useState<Open>(null);
  const [guest, setGuest] = useState<GuestContact>({ name: '', phone: '', city: '' });
  const [checked, setChecked] = useState(false);
  const [messages, setMessages] = useState(THREAD);
  const [chips, setChips] = useState(CHIPS);
  const [scope, setScope] = useState<Scope>('stone');
  const close = () => setOpen(null);

  return (
    <>
      <Block title="Buyer kit">
        <Demo name="StackHeader">
          <Card padded={false}>
            <StackHeader
              title="Ziarat White Marble"
              subtitle="SM-1000 · Rawalpindi"
              onBack={() => showToast({ message: 'Back pressed' })}
              right={<IconButton icon="share-social-outline" accessibilityLabel="Share" onPress={() => showToast({ message: 'Share pressed' })} />}
            />
          </Card>
        </Demo>

        <Demo name="Section · SpecTable">
          <Section title="Specifications" actionLabel="See all" onAction={() => showToast({ message: 'See all pressed' })}>
            <SpecTable
              rows={[
                ['Stone', 'Ziarat White'],
                ['Form', 'Slab'],
                ['Finish', 'Polished'],
                ['Thickness', '18 mm'],
                ['Origin', 'Imported'],
                ['Skipped when empty', null],
              ]}
            />
          </Section>
        </Demo>

        <Demo name="SellerNote">
          <SellerNote label="Verified seller — Rawalpindi" />
        </Demo>

        <Demo name="TrustPoints">
          <TrustPoints
            points={[
              { icon: 'shield-checkmark-outline', text: 'Every seller is checked by StoneMarket.' },
              { icon: 'videocam-outline', text: 'See the exact lot on video before you pay.' },
              { icon: 'car-outline', text: 'Delivery arranged by StoneMarket.' },
            ]}
          />
        </Demo>

        <Demo name="GuestFields" note="Name + phone of a signed-out buyer. Errors appear after “Check”.">
          <GuestFields value={guest} onChange={setGuest} withCity problems={checked ? guestProblems(guest) : undefined} />
          <Button label="Check" size="sm" variant="secondary" fullWidth={false} onPress={() => setChecked(true)} />
        </Demo>

        <Demo name="ThreadView · NotAvailable · PhotoViewer" note="Whole-screen components — each opens in a preview.">
          <View style={s.row}>
            <Button label="Thread" size="sm" variant="secondary" fullWidth={false} onPress={() => setOpen('thread')} />
            <Button label="Closed thread" size="sm" variant="secondary" fullWidth={false} onPress={() => setOpen('thread-closed')} />
            <Button label="Not available" size="sm" variant="secondary" fullWidth={false} onPress={() => setOpen('not-available')} />
            <Button label="Photo viewer" size="sm" variant="secondary" fullWidth={false} onPress={() => setOpen('photos')} />
          </View>
        </Demo>
      </Block>

      <Block title="Buyer search">
        <Demo name="RemovableChip">
          <View style={s.row}>
            <RemovableChip label="Marble" onRemove={() => showToast({ message: 'Filter removed' })} />
            <RemovableChip label="Polished" onRemove={() => showToast({ message: 'Filter removed' })} />
          </View>
        </Demo>
        <Demo name="ChipBar" note="Filters (count), city, sort, then the active filters.">
          <ChipBar
            showFilters
            showCity
            city={chips.find((c) => c.key === 'city')?.label ?? ''}
            sort="price_asc"
            chips={chips}
            onFilters={() => showToast({ message: 'Filters pressed' })}
            onCity={() => showToast({ message: 'City pressed' })}
            onSort={() => showToast({ message: 'Sort pressed' })}
            onRemove={(key) => setChips((list) => list.filter((c) => c.key !== key))}
            onClearAll={() => setChips([])}
          />
          {chips.length < CHIPS.length ? <Button label="Reset filters" size="sm" variant="ghost" fullWidth={false} onPress={() => setChips(CHIPS)} /> : null}
        </Demo>
        <Demo name="ScopeTabs">
          <ScopeTabs
            scopes={['stone', 'machinery', 'supplies']}
            scope={scope}
            onScope={setScope}
            links={[{ key: 'furniture', label: 'Furniture', onPress: () => showToast({ message: 'Opens the furniture section' }) }]}
          />
        </Demo>
      </Block>

      <Preview title="ThreadView" visible={open === 'thread' || open === 'thread-closed'} onClose={close}>
        <ThreadView
          messages={messages}
          closed={open === 'thread-closed'}
          closedNote="This inquiry is closed. Send a new one from the listing."
          header={
            <Text variant="caption" align="center">
              Q-1042 · Ziarat White Marble
            </Text>
          }
          onSend={(body) => {
            setMessages((list) => [...list, { id: `local-${list.length}`, body, mine: true, createdAt: '2026-01-05T10:00:00.000Z' }]);
            return Promise.resolve();
          }}
        />
      </Preview>

      <Preview title="NotAvailable (its buttons leave the gallery)" visible={open === 'not-available'} onClose={close}>
        <NotAvailable title="Blocks is not available yet" />
      </Preview>

      <PhotoViewer visible={open === 'photos'} photos={PHOTOS} title="Sample photos" onClose={close} />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
}));
