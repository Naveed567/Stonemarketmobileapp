import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import type { CityRow, ColourRow, StoneRow } from '@shared/stone-schema';

import { useMobileConfig } from '@/config/hooks';
import { Section, StackHeader } from '@/features/buyer/kit';
import { haptic } from '@/lib/haptics';
import { href, openWeb } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Card, Chip, Divider, EmptyState, ErrorState, Icon, Screen, Text, usePullToRefresh } from '@/ui';

import { useRateList } from '../api';
import { LinkChips, PageSkeleton, TextLink } from '../components/bits';
import { Faq } from '../components/Faq';
import { cityList, dateLabel, formatRs, listingCount, monthLabel, monthOfKey, rs } from '../prices';
import { categoryCap, marbleVsGranite, rateContents, rateFaq, shownChanges, type RateSectionId } from '../rate-list';
import type { RateListStone } from '../types';

const PRICE_FACTORS: readonly [string, string][] = [
  ['Stone type', 'local stone usually costs less than imported.'],
  ['Grade', 'supreme or select grades, the most even colour, cost more than B grade.'],
  ['Size', 'large slabs and counter pieces cost more per sq ft than standard tiles.'],
  ['Thickness', 'about 18–20 mm is standard; thicker costs more.'],
  ['Finish', 'polished, honed, brushed or flamed.'],
  ['Quantity', 'large or full-lot orders often get a better rate.'],
  ['City and transport', "distance from the seller's factory adds to the delivered cost."],
];

const COST_STEPS: readonly string[] = [
  'Measure each room: length × width in feet = square feet.',
  'Add 10% for cutting and breakage (up to 15% for patterns).',
  'Multiply by the rate per sq ft from the tables above.',
  'Add fixing, polishing and delivery, which are quoted separately.',
];

/**
 * /rate-list — this month's marble and granite prices (`GET /api/stones/rate-list`):
 * typical rates by colour and city, imported stones, the month's changes,
 * every stone A–Z (each row opens its hub) and the price FAQ with live numbers.
 */
export function RateListScreen() {
  const s = useStyles();
  const router = useRouter();
  const { config } = useMobileConfig();
  const query = useRateList();
  const { refetch } = query;
  const refresh = usePullToRefresh(refetch);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Partial<Record<RateSectionId, number>>>({});
  const [opened, setOpened] = useState<Record<string, boolean>>({ marble: true, granite: true });

  const data = query.data;
  if (!data)
    return (
      <Screen header={<StackHeader title="Rate list" />}>
        {query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} /> : <PageSkeleton />}
      </Screen>
    );

  const sec = data.sections;
  const categories = data.categories ?? [];
  const month = monthLabel(data.generatedAt);
  const date = dateLabel(data.generatedAt);
  const changes = shownChanges(sec?.changes);
  const L = formatRs(sec?.marble.local);
  const I = formatRs(sec?.marble.imported);
  const G = formatRs(sec?.granite.all);

  const openStone = (slug: string) => router.push(href(appRoutes.stoneHub(slug)));
  const jump = (id: RateSectionId) => {
    const y = offsets.current[id];
    if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  };
  const anchor = (id: RateSectionId, children: ReactNode) => (
    <View key={id} style={s.section} onLayout={(e) => {
        offsets.current[id] = e.nativeEvent.layout.y;
      }}>
      {children}
    </View>
  );

  return (
    <Screen mode="fixed" header={<StackHeader title="Rate list" subtitle={month ?? undefined} />}>
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} contentContainerStyle={s.content} refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}>
        <View style={s.section}>
          <Text variant="title">Marble &amp; granite price in Pakistan{month ? ` — ${month}` : ''}</Text>
          {sec ? (
            <Card style={s.answer}>
              <Text>
                {L ? `Local marble in Pakistan costs about ${L} per sq ft this month` : 'Local marble in Pakistan is priced per sq ft'}
                {I ? `, imported marble about ${I}` : ''}
                {G ? `, and granite about ${G}` : ''}. Rates below are from {listingCount(sec.listings)} by verified sellers in {cityList(sec.cities)}
                {date ? `, updated ${date}` : ''}.
              </Text>
            </Card>
          ) : null}
          <Text color="muted">
            Marble and granite in Pakistan are priced per square foot, and the rate depends on the stone, its grade, size, thickness and finish. Every rate here comes from a live StoneMarket listing, filmed on video at the seller&apos;s factory, so you
            can see the exact stone behind each price. Rates are supply-only and are reconfirmed with the seller before you pay.
          </Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips} accessibilityLabel="Contents">
          {rateContents(data).map((c) => (
            <Chip key={c.id} label={c.label} onPress={() => jump(c.id)} />
          ))}
        </ScrollView>

        {!sec && categories.length === 0 ? (
          <EmptyState icon="pricetags-outline" title="No live listings right now" message="Rates appear here as soon as sellers list stock." actionLabel="Browse stone" onAction={() => router.push(href(appRoutes.search()))} />
        ) : null}

        {sec
          ? anchor(
              'marble-price',
              <>
                <Text variant="heading">Marble price in Pakistan{month ? ` (${month})` : ''}</Text>
                <Text color="muted">
                  Pakistan is one of the region&apos;s major marble producers, with most quarries in Khyber Pakhtunkhwa and Balochistan. Local marbles such as Ziarat White, Sunny White and Sunny Grey are the most bought for floors and stairs, and
                  they usually cost less than imported marble.
                </Text>
                {sec.marble.colours.length > 0 ? <ColourTable title="Marble price by colour" rows={sec.marble.colours} onStone={openStone} /> : null}
                {sec.marble.importedStones.length > 0 ? (
                  <Section title="Imported marble price in Pakistan">
                    <Text color="muted">Imported marbles cost more than local ones because of freight and duties, and they offer veining you can&apos;t get locally.</Text>
                    <StoneRows rows={sec.marble.importedStones} imported onStone={openStone} />
                  </Section>
                ) : null}
                {sec.marble.cities.length > 0 ? <CityTable title="Marble price by city" note="Rates vary slightly by city because of transport. Typical rate of local marble." rows={sec.marble.cities} /> : null}
                {sec.popularMarble.length > 0 ? <Popular title="Popular marbles" rows={sec.popularMarble} /> : null}
              </>,
            )
          : null}

        {sec
          ? anchor(
              'granite-price',
              <>
                <Text variant="heading">Granite price in Pakistan{month ? ` (${month})` : ''}</Text>
                <Text color="muted">
                  Granite is harder than marble and handles heat, scratches and acidic spills far better, which makes it the first choice for kitchen counters, stairs and outdoor steps. Local granites usually cost less than imported ones, and
                  polished slabs more than standard tiles.
                </Text>
                {sec.granite.colours.length > 0 ? <ColourTable title="Granite price by colour" rows={sec.granite.colours} onStone={openStone} /> : null}
                {sec.granite.local.count > 0 || sec.granite.imported.count > 0 ? (
                  <Section title="Local vs imported granite price">
                    <Card padded={false}>
                      {[
                        { label: 'Local granite', ...sec.granite.local },
                        { label: 'Imported granite', ...sec.granite.imported },
                      ]
                        .filter((r) => r.count > 0)
                        .map((r, i) => (
                          <View key={r.label}>
                            {i > 0 ? <Divider /> : null}
                            <Row title={r.label} price={formatRs(r.range) ? `${formatRs(r.range)}/sq ft` : 'On request'} caption={listingCount(r.count)} />
                          </View>
                        ))}
                    </Card>
                  </Section>
                ) : null}
                {sec.granite.cities.length > 0 ? <CityTable title="Granite price by city" rows={sec.granite.cities} /> : null}
                {sec.popularGranite.length > 0 ? <Popular title="Popular granites" rows={sec.popularGranite} /> : null}
              </>,
            )
          : null}

        {anchor(
          'marble-vs-granite',
          <>
            <Text variant="heading">Marble vs granite: price and use</Text>
            <Card padded={false}>
              {marbleVsGranite(data).map(([aspect, marble, granite], i) => (
                <View key={aspect}>
                  {i > 0 ? <Divider /> : null}
                  <View style={s.compare} accessible accessibilityLabel={`${aspect}. Marble: ${marble}. Granite: ${granite}`}>
                    <Text variant="overline" color="muted">
                      {aspect}
                    </Text>
                    <View style={s.compareCols}>
                      <View style={s.flex}>
                        <Text variant="caption">Marble</Text>
                        <Text>{marble}</Text>
                      </View>
                      <View style={s.flex}>
                        <Text variant="caption">Granite</Text>
                        <Text>{granite}</Text>
                      </View>
                    </View>
                  </View>
                </View>
              ))}
            </Card>
            <Text color="muted">Many Pakistani homes use marble for floors and stairs and granite for the kitchen counter.</Text>
          </>,
        )}

        {anchor(
          'price-factors',
          <>
            <Text variant="heading">What affects the price</Text>
            <View style={s.bullets}>
              {PRICE_FACTORS.map(([k, v]) => (
                <View key={k} style={s.bullet}>
                  <Icon name="ellipse" size={6} color="brand" style={s.dot} />
                  <Text color="muted" style={s.flex}>
                    <Text variant="bodyStrong">{k}:</Text> {v}
                  </Text>
                </View>
              ))}
            </View>
          </>,
        )}

        {anchor(
          'cost',
          <>
            <Text variant="heading">How to calculate your cost</Text>
            <View style={s.bullets}>
              {COST_STEPS.map((step, i) => (
                <View key={step} style={s.bullet}>
                  <Text variant="bodyStrong" color="brand" style={s.stepNo}>
                    {i + 1}.
                  </Text>
                  <Text color="muted" style={s.flex}>
                    {step}
                  </Text>
                </View>
              ))}
            </View>
            <Text color="muted">Example: a 20 × 15 ft room is 300 sq ft; with 10% extra that&apos;s 330 sq ft × the rate.</Text>
            <TextLink label="Open the StoneMarket calculator" icon="calculator-outline" onPress={() => router.push(href(appRoutes.calculator))} />
          </>,
        )}

        {changes
          ? anchor(
              'changes',
              <>
                <Text variant="heading">This month&apos;s changes</Text>
                {(
                  [
                    { title: 'Rates up', rows: changes.up, sign: '↑', tone: 'danger' },
                    { title: 'Rates down', rows: changes.down, sign: '↓', tone: 'brand' },
                  ] as const
                )
                  .filter((b) => b.rows.length > 0)
                  .map((b) => (
                    <Section key={b.title} title={b.title}>
                      <Card padded={false}>
                        {b.rows.map((r, i) => (
                          <View key={r.slug}>
                            {i > 0 ? <Divider /> : null}
                            <Row title={r.name} price={`${b.sign} ${Math.abs(r.pct)}%`} priceColor={b.tone} caption={`${rs(r.from)} → ${rs(r.to)}`} onPress={() => openStone(r.slug)} />
                          </View>
                        ))}
                      </Card>
                    </Section>
                  ))}
                {changes.added.length > 0 ? (
                  <Section title="Newly listed">
                    <LinkChips links={changes.added.map((r) => ({ key: r.slug, label: r.name, path: appRoutes.stoneHub(r.slug) }))} />
                  </Section>
                ) : null}
                {monthOfKey(changes.since) ? <Text variant="caption">Rates are compared with the snapshot taken on 1 {monthOfKey(changes.since)}, using each stone&apos;s typical rate.</Text> : null}
              </>,
            )
          : null}

        {categories.length > 0
          ? anchor(
              'all-stones',
              <>
                <Text variant="heading">Every stone A–Z</Text>
                <Text color="muted">Every stone with live stock this month, by type. Open a stone for its rate by city and every slab on video.</Text>
                {categories.map((c) => {
                  const open = !!opened[c.category];
                  return (
                    <Card key={c.category} padded={false}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${categoryCap(c.category)}, ${c.stones.length} stone${c.stones.length === 1 ? '' : 's'}`}
                        accessibilityState={{ expanded: open }}
                        onPress={() => {
                          haptic('selection');
                          setOpened((o) => ({ ...o, [c.category]: !open }));
                        }}
                        style={({ pressed }) => [s.fold, pressed && s.pressed]}
                      >
                        <Text variant="subheading" style={s.flex}>
                          {categoryCap(c.category)}
                        </Text>
                        <Text variant="caption">
                          {c.stones.length} stone{c.stones.length === 1 ? '' : 's'}
                        </Text>
                        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color="muted" />
                      </Pressable>
                      {open
                        ? c.stones.map((st) => (
                            <View key={st.slug}>
                              <Divider />
                              <Row title={st.name} sub={st.cities.map((x) => x.city).join(', ')} price={stonePrice(st)} caption={listingCount(st.count)} onPress={() => openStone(st.slug)} />
                            </View>
                          ))
                        : null}
                    </Card>
                  );
                })}
              </>,
            )
          : null}

        {anchor(
          'faq',
          <>
            <Text variant="heading">Marble and granite prices: FAQ</Text>
            <Faq items={rateFaq(data, date)} />
          </>,
        )}

        <View style={s.section}>
          <Text variant="caption">
            Supply-only seller rates per square foot{sec ? `, from ${listingCount(sec.listings)} by verified sellers` : ''}. Natural stone varies by block and lot. Rates are reconfirmed with the seller before you pay. Order through StoneMarket
            with the buyer guarantee: watch the video, send a message, and we confirm price and availability for you.
          </Text>
          {config.urls.guarantee ? <TextLink label="Read the buyer guarantee" icon="open-outline" onPress={() => void openWeb(config.urls.guarantee as string)} /> : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

/** "Rs 90–460/sq ft" (true min–max of the stone) · "On request". */
const stonePrice = (st: Pick<RateListStone, 'range'>): string => (formatRs(st.range) ? `${formatRs(st.range)}/sq ft` : 'On request');

interface RowProps {
  title: string;
  sub?: string | null;
  price: string;
  priceColor?: 'brand' | 'danger';
  caption?: string;
  badge?: string;
  onPress?: () => void;
  children?: ReactNode;
}

/** One line of a rate table: name (+ cities) on the left, rate and count on the right. */
function Row({ title, sub, price, priceColor = 'brand', caption, badge, onPress, children }: RowProps) {
  const s = useStyles();
  const body = (
    <>
      <View style={s.rowLeft}>
        <View style={s.rowTitle}>
          <Text variant="bodyStrong" style={s.shrink}>
            {title}
          </Text>
          {badge ? <Badge label={badge} tone="neutral" /> : null}
        </View>
        {sub ? (
          <Text variant="caption" numberOfLines={2}>
            {sub}
          </Text>
        ) : null}
        {children}
      </View>
      <View style={s.rowRight}>
        <Text variant="bodyStrong" color={priceColor} align="right">
          {price}
        </Text>
        {caption ? (
          <Text variant="caption" align="right">
            {caption}
          </Text>
        ) : null}
      </View>
      {onPress ? <Icon name="chevron-forward" size={16} color="subtle" /> : null}
    </>
  );
  const label = [title, badge, price, caption, sub].filter(Boolean).join(', ');
  if (!onPress)
    return (
      <View style={s.row} accessible={!children} accessibilityLabel={children ? undefined : label}>
        {body}
      </View>
    );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.row, pressed && s.pressed]}>
      {body}
    </Pressable>
  );
}

function ColourTable({ title, rows, onStone }: { title: string; rows: readonly ColourRow[]; onStone: (slug: string) => void }) {
  const s = useStyles();
  return (
    <Section title={title}>
      <Card padded={false}>
        {rows.map((r, i) => (
          <View key={r.key}>
            {i > 0 ? <Divider /> : null}
            <Row title={r.label} price={formatRs(r.range) ? `${formatRs(r.range)}/sq ft` : 'On request'} caption={listingCount(r.count)}>
              <View style={s.links}>
                {r.stones.map((st) => (
                  <Pressable key={st.slug} accessibilityRole="link" accessibilityLabel={`${st.name} prices`} hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }} onPress={() => onStone(st.slug)}>
                    <Text variant="label" color="brand">
                      {st.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Row>
          </View>
        ))}
      </Card>
    </Section>
  );
}

function CityTable({ title, note, rows }: { title: string; note?: string; rows: readonly CityRow[] }) {
  return (
    <Section title={title}>
      {note ? <Text color="muted">{note}</Text> : null}
      <Card padded={false}>
        {rows.map((r, i) => (
          <View key={r.city}>
            {i > 0 ? <Divider /> : null}
            <Row title={r.city} sub={r.lowest != null ? `Lowest ${rs(r.lowest)}` : null} price={formatRs(r.range) ? `${formatRs(r.range)}/sq ft` : '—'} caption={listingCount(r.count)} />
          </View>
        ))}
      </Card>
    </Section>
  );
}

function StoneRows({ rows, imported, onStone }: { rows: readonly StoneRow[]; imported?: boolean; onStone: (slug: string) => void }) {
  return (
    <Card padded={false}>
      {rows.map((r, i) => (
        <View key={r.slug}>
          {i > 0 ? <Divider /> : null}
          <Row title={r.name} badge={imported ? 'Imported' : undefined} price={formatRs(r.range) ? `${formatRs(r.range)}/sq ft` : 'On request'} caption={listingCount(r.count)} onPress={() => onStone(r.slug)} />
        </View>
      ))}
    </Card>
  );
}

function Popular({ title, rows }: { title: string; rows: readonly StoneRow[] }) {
  return (
    <Section title={title}>
      <LinkChips links={rows.map((r) => ({ key: r.slug, label: formatRs(r.range) ? `${r.name} · ${formatRs(r.range)}` : r.name, path: appRoutes.stoneHub(r.slug) }))} />
    </Section>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  content: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm, paddingBottom: t.spacing.xxxl, gap: t.spacing.xxl },
  section: { gap: t.spacing.md },
  answer: { backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
  bleed: { marginHorizontal: -t.layout.screenPadding, flexGrow: 0 },
  chips: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, minHeight: 56, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  rowLeft: { flex: 1, gap: 2 },
  rowTitle: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.spacing.sm },
  rowRight: { alignItems: 'flex-end', gap: 1, maxWidth: '48%' },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.spacing.md, rowGap: t.spacing.xs, marginTop: t.spacing.xs },
  compare: { gap: t.spacing.sm, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  compareCols: { flexDirection: 'row', gap: t.spacing.lg },
  bullets: { gap: t.spacing.sm },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  dot: { marginTop: 9 },
  stepNo: { width: 20 },
  fold: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, minHeight: 56, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
}));
