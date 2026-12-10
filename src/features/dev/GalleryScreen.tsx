import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { ApiError } from '@/api';
import { ListingCard, ListingCardSkeleton } from '@/features/listings/components/ListingCard';
import type { PublicListing } from '@/features/listings/types';
import type { PhoneKind } from '@/lib/phone';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles, useTheme, type TextVariant, type ThemeColors } from '@/theme';
import {
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Input,
  ListItem,
  OtpInput,
  PasswordInput,
  PhoneInput,
  PriceText,
  ResendButton,
  Screen,
  SegmentedControl,
  Select,
  Sheet,
  Skeleton,
  Text,
  showToast,
  useCountdown,
} from '@/ui';

const VARIANTS: TextVariant[] = ['display', 'title', 'heading', 'subheading', 'body', 'bodyStrong', 'label', 'caption', 'overline'];
const SWATCHES: (keyof ThemeColors)[] = ['page', 'surface', 'surfaceAlt', 'brand', 'brandDark', 'brandTint', 'ink', 'muted', 'subtle', 'line', 'danger', 'warning', 'success', 'info'];

const SAMPLE: PublicListing = {
  id: '000000000000000000000000',
  refNumber: 'SM-1000',
  title: 'Sample Ziarat White Marble',
  description: null,
  stoneCategory: 'marble',
  stoneName: 'Ziarat White',
  altNames: [],
  originCity: null,
  form: 'slab',
  finish: 'polished',
  priceAmount: 450,
  priceUnit: 'per_sqft',
  priceType: 'fixed',
  thicknessMm: 18,
  sizeDescription: null,
  availableQuantity: null,
  city: 'Rawalpindi',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  coverUrl: null,
  media: [],
  seller: { label: 'Verified seller — Rawalpindi' },
};

/** Hidden developer screen: every design-system component in one place. Open it from Account (development builds, or 7 taps on the version). */
export function GalleryScreen() {
  const t = useTheme();
  const s = useStyles();
  const router = useRouter();
  const [chip, setChip] = useState('marble');
  const [segment, setSegment] = useState<'stone' | 'furniture' | 'machinery'>('stone');
  const [city, setCity] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [kind, setKind] = useState<PhoneKind>('pk');
  const [otp, setOtp] = useState('');
  const [text, setText] = useState('');
  const [sheet, setSheet] = useState(false);
  const countdown = useCountdown(30);

  return (
    <Screen
      mode="form"
      header={
        <View style={s.bar}>
          <IconButton icon="chevron-back" accessibilityLabel="Back" variant="surface" onPress={() => (router.canGoBack() ? router.back() : router.replace(href(appRoutes.buyerHome)))} />
          <Text variant="heading">UI gallery</Text>
          <View style={s.barSpacer} />
        </View>
      }
      contentStyle={s.content}
    >
      <Block title="Colours">
        <View style={s.wrap}>
          {SWATCHES.map((name) => (
            <View key={name} style={s.swatch}>
              <View style={[s.swatchColor, { backgroundColor: t.colors[name] }]} />
              <Text variant="caption">{name}</Text>
            </View>
          ))}
        </View>
      </Block>

      <Block title="Type">
        {VARIANTS.map((variant) => (
          <Text key={variant} variant={variant}>
            {variant} — Marble & granite
          </Text>
        ))}
        <PriceText size="lg">Rs 1,500/sq ft</PriceText>
        <PriceText>Rs 950 / bag (50 kg)</PriceText>
        <PriceText size="sm" onRequest>
          Price on request
        </PriceText>
      </Block>

      <Block title="Buttons">
        <Button label="Primary" onPress={() => showToast({ kind: 'success', message: 'Primary pressed' })} />
        <Button label="Secondary" variant="secondary" icon="heart-outline" />
        <Button label="Ghost" variant="ghost" />
        <Button label="Danger" variant="danger" icon="trash-outline" />
        <Button label="Loading" loading />
        <Button label="Disabled" disabled />
        <View style={s.row}>
          <Button label="Small" size="sm" />
          <Button label="Small ghost" size="sm" variant="ghost" iconRight="arrow-forward" />
        </View>
        <View style={s.row}>
          <IconButton icon="heart-outline" accessibilityLabel="Save" />
          <IconButton icon="share-social-outline" accessibilityLabel="Share" variant="tinted" />
          <IconButton icon="close" accessibilityLabel="Close" variant="surface" />
          <View style={s.overlayDemo}>
            <IconButton icon="chevron-back" accessibilityLabel="Back" variant="overlay" />
          </View>
        </View>
      </Block>

      <Block title="Form controls">
        <Input label="Text input" placeholder="Business name" icon="business-outline" value={text} onChangeText={setText} hint="Shown on your listings." />
        <Input label="With an error" value="x" onChangeText={() => undefined} error="That name looks too short" />
        <Input label="Multiline" optional multiline placeholder="Tell buyers about this stone" />
        <PasswordInput mode="new" hint="At least 8 characters, not only digits." />
        <PhoneInput value={phone} onChangeText={setPhone} kind={kind} onKindChange={setKind} />
        <OtpInput value={otp} onChangeText={setOtp} hint="6 digits, autofills from SMS" />
        <ResendButton secondsLeft={countdown.secondsLeft} onPress={() => countdown.restart(30)} />
        <Select
          label="City"
          placeholder="Choose a city"
          icon="location-outline"
          value={city}
          onChange={setCity}
          options={['Islamabad', 'Rawalpindi', 'Lahore', 'Karachi', 'Peshawar', 'Faisalabad', 'Multan', 'Quetta', 'Sialkot'].map((c) => ({ value: c, label: c }))}
        />
      </Block>

      <Block title="Chips, badges, tabs">
        <View style={s.wrap}>
          {['marble', 'granite', 'onyx'].map((c) => (
            <Chip key={c} label={c.charAt(0).toUpperCase() + c.slice(1)} count={c === 'marble' ? 296 : undefined} selected={chip === c} onPress={() => setChip(c)} />
          ))}
          <Chip label="With icon" icon="swap-vertical" onPress={() => undefined} />
        </View>
        <View style={s.wrap}>
          <Badge label="Verified seller" icon="shield-checkmark" />
          <Badge label="Neutral" tone="neutral" />
          <Badge label="Under review" tone="info" />
          <Badge label="Changes needed" tone="warning" />
          <Badge label="Rejected" tone="danger" />
          <Badge label="Live" tone="success" />
        </View>
        <SegmentedControl
          value={segment}
          onChange={setSegment}
          segments={[
            { value: 'stone', label: 'Stone' },
            { value: 'furniture', label: 'Furniture' },
            { value: 'machinery', label: 'Machinery' },
          ]}
        />
      </Block>

      <Block title="Cards and lists">
        <Card>
          <Text variant="subheading">Card</Text>
          <Text color="muted">White surface, 20-pt radius, warm border.</Text>
        </Card>
        <Card elevated onPress={() => showToast({ message: 'Card pressed' })} accessibilityLabel="Pressable card">
          <Text variant="subheading">Elevated, pressable card</Text>
        </Card>
        <Card padded={false}>
          <ListItem icon="person-outline" title="List item" subtitle="With a subtitle" onPress={() => undefined} />
          <Divider inset={64} />
          <ListItem icon="location-outline" title="With a value" value="Lahore" onPress={() => undefined} />
          <Divider inset={64} />
          <ListItem icon="open-outline" title="External link" trailing="external" onPress={() => undefined} />
          <Divider inset={64} />
          <ListItem icon="log-out-outline" title="Danger" tone="danger" trailing="none" onPress={() => undefined} />
        </Card>
        <View style={s.row}>
          <Avatar name="Ali Raza" />
          <Avatar name="Stone House" size={40} />
          <Avatar size={56} />
        </View>
        <View style={s.cards}>
          <View style={s.cardCell}>
            <ListingCard listing={SAMPLE} onPress={() => showToast({ message: 'Listing card pressed' })} />
          </View>
          <View style={s.cardCell}>
            <ListingCardSkeleton />
          </View>
        </View>
      </Block>

      <Block title="Feedback">
        <Banner tone="info" title="Info banner" message="Your application is with StoneMarket." />
        <Banner tone="success" message="Saved." />
        <Banner tone="warning" title="Changes needed" message="Upload a clearer photo of your CNIC." actionLabel="Open documents" onAction={() => undefined} />
        <Banner tone="danger" message="Incorrect phone number or password" />
        <View style={s.row}>
          <Button label="Toast" size="sm" variant="secondary" onPress={() => showToast({ message: 'Link copied' })} />
          <Button label="Success" size="sm" variant="secondary" onPress={() => showToast({ kind: 'success', message: 'Inquiry sent' })} />
          <Button label="Error" size="sm" variant="secondary" onPress={() => showToast({ kind: 'error', message: 'Could not save. Try again.', actionLabel: 'Retry' })} />
        </View>
        <Button label="Open bottom sheet" variant="secondary" onPress={() => setSheet(true)} />
        <View style={s.skeletons}>
          <Skeleton width={56} height={56} radius={28} />
          <View style={s.skeletonLines}>
            <Skeleton width="70%" />
            <Skeleton width="45%" />
          </View>
        </View>
        <Card padded={false}>
          <EmptyState icon="heart-outline" title="Nothing saved yet" message="Tap the heart on a listing to keep it here." actionLabel="Browse listings" onAction={() => undefined} />
        </Card>
        <Card padded={false}>
          <ErrorState error={new ApiError({ kind: 'network', message: 'No connection. Check your internet and try again.' })} onRetry={() => undefined} />
        </Card>
      </Block>

      <Block title="Icons (Ionicons)">
        <View style={s.wrap}>
          {(['home', 'search', 'heart', 'chatbubbles', 'person', 'pricetags', 'cube', 'grid', 'shield-checkmark', 'location', 'play', 'share-social-outline'] as const).map((name) => (
            <Icon key={name} name={name} size={26} color="brand" />
          ))}
        </View>
      </Block>

      <Sheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="Bottom sheet"
        description="Slides up, dims the page, closes on backdrop tap or Back."
        footer={<Button label="Done" onPress={() => setSheet(false)} />}
      >
        <Text color="muted">Use it for pickers, confirmations and short forms.</Text>
      </Sheet>
    </Screen>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.block}>
      <Text variant="overline" color="brand">
        {title}
      </Text>
      {children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: t.layout.screenPadding, paddingVertical: t.spacing.sm },
  barSpacer: { width: 44 },
  content: { gap: t.spacing.xxl, paddingTop: t.spacing.md },
  block: { gap: t.spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm, alignItems: 'center' },
  swatch: { alignItems: 'center', gap: 4, width: 72 },
  swatchColor: { width: 56, height: 40, borderRadius: t.radii.sm, borderWidth: 1, borderColor: t.colors.line },
  overlayDemo: { padding: 6, borderRadius: t.radii.md, backgroundColor: t.colors.muted },
  cards: { flexDirection: 'row', gap: t.spacing.md },
  cardCell: { flex: 1 },
  skeletons: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  skeletonLines: { flex: 1, gap: t.spacing.sm },
}));
