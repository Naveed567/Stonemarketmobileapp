import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { SHEET_UNIT_LABELS, parseSheet, sheetSqft, type SheetUnit } from '@shared/user-ui-utils/measure';

import { Section, StackHeader, useTeamContact } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Banner, Button, Card, Divider, IconButton, Input, Screen, SegmentedControl, Select, Text, usePullToRefresh, type SelectOption } from '@/ui';

import { useCalculatorListings } from '../api';
import {
  CALCULATOR_FAQ,
  GROUP_NAMES,
  PLOT_NOTE,
  badLineHint,
  emptyQuick,
  estimateRef,
  freshness,
  groupLabel,
  groupRateText,
  newGroup,
  preselected,
  quickAskText,
  quickResult,
  rowIsPriced,
  rupees,
  sheetShareText,
  sheetSummary,
  stoneOptionNote,
  stonesByCategory,
  unitExample,
  unitPlaceholder,
  type CalcListing,
  type QuickState,
  type SheetGroup,
} from '../calculator';
import { Faq } from '../components/Faq';

type Tab = 'quick' | 'sheet';

const TABS = [
  { value: 'quick', label: 'Quick estimate' },
  { value: 'sheet', label: 'Measurement sheet' },
] as const;
const MODES = [
  { value: 'rooms', label: 'By rooms (ft)' },
  { value: 'plot', label: 'By plot size' },
] as const;
const PLOT_UNITS = [
  { value: 'marla', label: 'Marla' },
  { value: 'kanal', label: 'Kanal' },
] as const;
const FLOORS = [
  { value: '1', label: '1 floor' },
  { value: '2', label: '2 floors' },
  { value: '3', label: '3 floors' },
] as const;
const UNITS = (['in', 'ft'] as const).map((u) => ({ value: u, label: SHEET_UNIT_LABELS[u] }));
const NAME_OPTIONS: SelectOption[] = GROUP_NAMES.map((n) => ({ value: n, label: n }));

/**
 * /calculator — the site's stone calculator: a quick estimate (rooms in feet,
 * or a plot in marla / kanal) or a measurement sheet (one "36 x 9" per line,
 * inches or feet, per section), costed at live seller rates
 * (`GET /api/listings/calculator`). `?stone=<ref>` preselects a stone. The
 * estimate goes to the StoneMarket desk on WhatsApp.
 */
export function CalculatorScreen() {
  const s = useStyles();
  const params = useLocalSearchParams<{ stone?: string | string[] }>();
  const stoneRef = Array.isArray(params.stone) ? params.stone[0] : params.stone;
  const query = useCalculatorListings();
  const { refetch } = query;
  const refresh = usePullToRefresh(refetch);
  const [tab, setTab] = useState<Tab>('quick');
  const [quick, setQuick] = useState<QuickState>(emptyQuick);
  const [groups, setGroups] = useState<SheetGroup[]>(() => [newGroup('g0')]);
  const [now] = useState(() => Date.now());
  const [ref] = useState(() => estimateRef(Date.now(), Math.random()));

  const listings = query.data ?? [];
  const preselect = preselected(listings, stoneRef);
  const options: SelectOption[] = stonesByCategory(listings).flatMap((g) => g.listings.map((l) => ({ value: l.id, label: l.stoneName, description: `${g.label} · ${stoneOptionNote(l)}` })));
  const byId = (id: string | null | undefined): CalcListing | null => (id ? (listings.find((l) => l.id === id) ?? null) : null);
  /** A `?stone=` link fills the quick estimate and the first section until the buyer picks something else. */
  const listingOfGroup = (g: SheetGroup): CalcListing | null => byId(g.stoneId ?? (g.id === groups[0]?.id ? preselect?.id : null));

  return (
    <Screen mode="form" header={<StackHeader title="Stone calculator" />} refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />} contentStyle={s.content}>
      <Text color="muted">Rooms or marla / kanal to square feet, or type your mistri ki measurement sheet — live cost at real seller rates, with 10% wastage built in.</Text>

      {query.isError ? (
        <Banner tone="warning" message="Seller rates could not be loaded. You can still work out the square feet." actionLabel="Try again" onAction={() => void query.refetch()} />
      ) : null}

      <SegmentedControl segments={TABS} value={tab} onChange={setTab} accessibilityLabel="Calculator mode" />

      {tab === 'quick' ? (
        <QuickTab state={quick} setState={setQuick} stone={byId(quick.stoneId ?? preselect?.id)} options={options} loading={query.isPending} now={now} />
      ) : (
        <SheetTab groups={groups} setGroups={setGroups} listingOf={listingOfGroup} options={options} loading={query.isPending} now={now} estimateRef={ref} />
      )}

      <Section title="Calculator questions">
        <Faq items={CALCULATOR_FAQ} />
      </Section>
    </Screen>
  );
}

function StoneSelect({ value, options, loading, onChange }: { value: string | null; options: readonly SelectOption[]; loading: boolean; onChange: (id: string) => void }) {
  return (
    <Select
      label="Stone"
      title="Select stone"
      placeholder={loading ? 'Loading seller rates…' : options.length ? 'Select stone…' : 'No stone to pick'}
      value={value}
      options={options}
      onChange={onChange}
      disabled={!options.length}
      searchable
      icon="layers-outline"
    />
  );
}

function FreshnessNote({ listing, now }: { listing: CalcListing | null; now: number }) {
  const f = freshness(listing, now);
  if (!f) return null;
  if (f.tone === 'fresh') return <Text variant="caption">{f.label}</Text>;
  return <Badge label={f.label} tone={f.tone === 'unconfirmed' ? 'warning' : 'neutral'} icon={f.tone === 'unconfirmed' ? 'alert-circle-outline' : undefined} />;
}

interface QuickTabProps {
  state: QuickState;
  setState: (update: (q: QuickState) => QuickState) => void;
  stone: CalcListing | null;
  options: readonly SelectOption[];
  loading: boolean;
  now: number;
}

function QuickTab({ state, setState, stone, options, loading, now }: QuickTabProps) {
  const s = useStyles();
  const router = useRouter();
  const team = useTeamContact();
  const result = quickResult(state, stone);
  const setRoom = (index: number, patch: { l?: string; w?: string }) => setState((q) => ({ ...q, rooms: q.rooms.map((row, j) => (j === index ? { ...row, ...patch } : row)) }));

  return (
    <View style={s.stack}>
      <SegmentedControl segments={MODES} value={state.mode} onChange={(mode) => setState((q) => ({ ...q, mode }))} accessibilityLabel="Measure by" />

      {state.mode === 'rooms' ? (
        <View style={s.stack}>
          {state.rooms.map((room, i) => (
            <View key={i} style={s.roomRow}>
              <Input containerStyle={s.flex} placeholder="Length (ft)" accessibilityLabel={`Room ${i + 1} length in feet`} keyboardType="decimal-pad" value={room.l} onChangeText={(l) => setRoom(i, { l })} maxLength={8} />
              <Text color="subtle">×</Text>
              <Input containerStyle={s.flex} placeholder="Width (ft)" accessibilityLabel={`Room ${i + 1} width in feet`} keyboardType="decimal-pad" value={room.w} onChangeText={(w) => setRoom(i, { w })} maxLength={8} />
              {state.rooms.length > 1 ? (
                <IconButton icon="trash-outline" accessibilityLabel={`Remove room ${i + 1}`} color="muted" onPress={() => setState((q) => ({ ...q, rooms: q.rooms.filter((_, j) => j !== i) }))} />
              ) : null}
            </View>
          ))}
          <Button label="Add room" icon="add" variant="ghost" size="sm" fullWidth={false} onPress={() => setState((q) => ({ ...q, rooms: [...q.rooms, { l: '', w: '' }] }))} />
        </View>
      ) : (
        <View style={s.stack}>
          <Input label="Plot size" placeholder="Size" keyboardType="decimal-pad" value={state.plotValue} onChangeText={(plotValue) => setState((q) => ({ ...q, plotValue }))} maxLength={8} />
          <SegmentedControl segments={PLOT_UNITS} value={state.plotUnit} onChange={(plotUnit) => setState((q) => ({ ...q, plotUnit }))} accessibilityLabel="Plot unit" />
          <SegmentedControl segments={FLOORS} value={state.floors === '2' || state.floors === '3' ? state.floors : '1'} onChange={(floors) => setState((q) => ({ ...q, floors }))} accessibilityLabel="Floors" />
          <Text variant="caption">{PLOT_NOTE}</Text>
        </View>
      )}

      <Input label="Wastage %" keyboardType="number-pad" value={state.wastage} onChangeText={(wastage) => setState((q) => ({ ...q, wastage }))} maxLength={2} />
      <StoneSelect value={stone?.id ?? null} options={options} loading={loading} onChange={(stoneId) => setState((q) => ({ ...q, stoneId }))} />

      {result.baseSqft > 0 ? (
        <Card style={s.result}>
          <Text>
            <Text variant="bodyStrong">{result.totalSqft.toFixed(0)} sq ft</Text> ({result.baseSqft.toFixed(0)} + {result.wastagePct}% wastage)
          </Text>
          {stone ? (
            <>
              <Text variant="heading" color="brand">
                {result.cost != null ? `${rupees(result.cost)} — ${stone.stoneName}` : `${stone.stoneName} — price on request`}
              </Text>
              <FreshnessNote listing={stone} now={now} />
              <View style={s.actions}>
                <Button label="View this stone" variant="secondary" size="sm" fullWidth={false} onPress={() => router.push(href(appRoutes.listing(stone)))} />
                {team.whatsappNumber ? (
                  <Button label="Ask about this" icon="logo-whatsapp" size="sm" fullWidth={false} onPress={() => team.openWhatsApp(quickAskText(result.totalSqft, stone), { id: stone.id, vertical: 'stone' })} />
                ) : null}
              </View>
            </>
          ) : (
            <Text color="muted">Select a stone above to see the cost.</Text>
          )}
          <Text variant="caption">Supply only — cutting, transport and fixing not included. The StoneMarket team confirms the final rate.</Text>
        </Card>
      ) : null}
    </View>
  );
}

interface SheetTabProps {
  groups: SheetGroup[];
  setGroups: (update: (g: SheetGroup[]) => SheetGroup[]) => void;
  listingOf: (g: SheetGroup) => CalcListing | null;
  options: readonly SelectOption[];
  loading: boolean;
  now: number;
  estimateRef: string;
}

function SheetTab({ groups, setGroups, listingOf, options, loading, now, estimateRef: ref }: SheetTabProps) {
  const s = useStyles();
  const team = useTeamContact();
  const update = (id: string, patch: Partial<SheetGroup>) => setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const summary = sheetSummary(groups, listingOf, now);
  const message = sheetShareText(summary, ref);

  return (
    <View style={s.stack}>
      {groups.map((g, index) => {
        const listing = listingOf(g);
        const unit: SheetUnit = g.unit;
        const lines = parseSheet(g.text, unit);
        return (
          <Card key={g.id} style={s.stack}>
            <View style={s.roomRow}>
              <View style={s.flex}>
                <Select label={`Section ${index + 1}`} title="Section" value={g.name} options={NAME_OPTIONS} onChange={(name) => update(g.id, { name })} />
              </View>
              {groups.length > 1 ? (
                <IconButton icon="trash-outline" accessibilityLabel={`Remove section ${groupLabel(g)}`} color="muted" style={s.remove} onPress={() => setGroups((gs) => gs.filter((x) => x.id !== g.id))} />
              ) : null}
            </View>
            {g.name === 'Other' ? <Input placeholder="Name…" accessibilityLabel="Section name" value={g.customName} onChangeText={(customName) => update(g.id, { customName })} maxLength={40} /> : null}

            <StoneSelect value={listing?.id ?? null} options={options} loading={loading} onChange={(stoneId) => update(g.id, { stoneId, rate: null })} />
            <FreshnessNote listing={listing} now={now} />
            <Input
              label="Rate (Rs/sq ft)"
              placeholder="Rate (Rs/sq ft)"
              keyboardType="number-pad"
              value={groupRateText(g, listing)}
              onChangeText={(rate) => update(g.id, { rate })}
              hint={g.rate !== null ? 'custom rate' : undefined}
              maxLength={7}
            />

            <View style={s.unitRow}>
              <Text variant="label" color="muted">
                Naap:
              </Text>
              <SegmentedControl segments={UNITS} value={unit} onChange={(next) => update(g.id, { unit: next })} accessibilityLabel="Measurement unit" style={s.unit} />
            </View>
            <Text variant="caption">{unitExample(unit)}</Text>
            <Input
              multiline
              accessibilityLabel={`${groupLabel(g)} measurements, one per line`}
              placeholder={unitPlaceholder(unit)}
              value={g.text}
              onChangeText={(text) => update(g.id, { text })}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              maxLength={4000}
            />

            {lines.length > 0 ? (
              <View style={s.lines}>
                {lines.map((line, i) => (
                  <View key={i} style={s.line}>
                    <Text variant="caption" color={line.ok ? 'muted' : 'danger'} numberOfLines={1} style={s.flex}>
                      {line.raw.trim()}
                    </Text>
                    <Text variant="caption" color={line.ok ? 'muted' : 'danger'} align="right" style={s.lineRight}>
                      {line.ok ? `${line.sqft.toFixed(2)} sq ft` : badLineHint(unit)}
                    </Text>
                  </View>
                ))}
                <Divider />
                <View style={s.line}>
                  <Text variant="label" style={s.flex}>
                    {groupLabel(g)} ({SHEET_UNIT_LABELS[unit]})
                  </Text>
                  <Text variant="label">{sheetSqft(lines).toFixed(2)} sq ft</Text>
                </View>
              </View>
            ) : null}
          </Card>
        );
      })}

      <Button label="Add section (Stairs, Kitchen…)" icon="add" variant="secondary" onPress={() => setGroups((gs) => [...gs, newGroup(`g${Date.now().toString(36)}`)])} />

      {summary.rows.length > 0 ? (
        <Card padded={false}>
          <View style={s.summaryHead}>
            <Text variant="subheading">Estimate summary</Text>
            <Text variant="caption">{ref}</Text>
          </View>
          {summary.rows.map((r) => (
            <View key={r.key}>
              <Divider />
              <View style={s.summaryRow} accessible accessibilityLabel={`${r.label}, ${r.sqft.toFixed(1)} sq ft, ${rowIsPriced(r) ? rupees(r.amount as number) : 'rate to be confirmed'}`}>
                <View style={s.flex}>
                  <Text variant="bodyStrong">{r.label}</Text>
                  <Text variant="caption">{r.sqft.toFixed(1)} sq ft</Text>
                </View>
                {rowIsPriced(r) ? <Text variant="bodyStrong">{rupees(r.amount as number)}</Text> : <Badge label="rate to be confirmed" tone="warning" />}
              </View>
            </View>
          ))}
          <Divider />
          <View style={s.summaryRow}>
            <View style={s.flex}>
              <Text variant="subheading">Total</Text>
              <Text variant="caption">{summary.grandSqft.toFixed(1)} sq ft</Text>
            </View>
            <Text variant="heading" color="brand">
              {summary.grandPkr > 0 ? rupees(summary.grandPkr) : '—'}
            </Text>
          </View>
          <View style={s.summaryFoot}>
            <Text variant="caption">
              Supply only — cutting, transport and fixing not included.
              {summary.hasUnconfirmed ? ' Lines marked "rate to be confirmed" are not included in the PKR total.' : ''}
            </Text>
            {team.whatsappNumber ? <Button label="Send to StoneMarket" icon="logo-whatsapp" onPress={() => team.openWhatsApp(message)} /> : null}
            <Button label="Share estimate" icon="share-outline" variant="secondary" onPress={() => void Share.share({ message }).catch(() => undefined)} />
          </View>
        </Card>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  content: { gap: t.spacing.xl, paddingTop: t.spacing.sm },
  stack: { gap: t.spacing.md },
  roomRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  remove: { alignSelf: 'flex-end' },
  result: { gap: t.spacing.sm, backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm, marginTop: t.spacing.xs },
  unitRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  unit: { flex: 1 },
  lines: { gap: t.spacing.xs },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.md },
  lineRight: { flexShrink: 1, maxWidth: '65%' },
  summaryHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: t.spacing.md, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  summaryFoot: { gap: t.spacing.md, padding: t.spacing.lg },
}));
