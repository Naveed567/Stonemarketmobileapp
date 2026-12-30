import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Badge, Banner, Button, Chip, IconButton, Screen, Select, Skeleton, Text, usePullToRefresh } from '@/ui';
import { VERTICAL_LABELS, type DatePreset, type GroupBy, type ReportFilters, type ReportVertical } from '@shared/reports';

import { QueryView, Section, StackHeader, StatTile, SwitchRow, TabChips, formatDate } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useMyReport } from '../api';
import { ReportChart } from '../components/ReportChart';
import {
  GROUP_OPTIONS,
  METRIC_OPTIONS,
  PERIOD_OPTIONS,
  SORT_OPTIONS,
  changePercent,
  chartSummary,
  figure,
  groupLabel,
  hasFigures,
  initialFilters,
  metricLabel,
  pageSummary,
  patchFilters,
  previousNote,
  rangeLabel,
  sortPatch,
} from '../model';
import type { MineReport, ReportKpi, ReportRow } from '../types';

const ALL = '';
const PERIOD_TABS = PERIOD_OPTIONS.map((p) => ({ key: p.value, label: p.label }));
const METRIC_TABS = METRIC_OPTIONS.map((m) => ({ key: m.value, label: m.label }));

/**
 * Reports (`/dashboard/reports`): how buyers find and respond to the seller's
 * own listings — views, clicks, shares and inquiries over a period, compared
 * with the period before, as tiles, a chart and a per-listing table
 * (`GET /api/reports/mine`). No buyer names or contacts anywhere: inquiries
 * appear by reference only.
 */
export function ReportsScreen() {
  const s = useStyles();
  // "Today" is fixed when the screen opens, so a period means the same days for as long as it is open.
  const [now] = useState(() => new Date());
  const [filters, setFilters] = useState<ReportFilters>(() => initialFilters(now));
  const report = useMyReport(filters);
  const refresh = usePullToRefresh(report.refetch);
  const set = (patch: Partial<ReportFilters>) => setFilters((f) => patchFilters(f, patch, now));

  return (
    <Screen
      edges={['top']}
      padded={false}
      header={<StackHeader title="Reports" subtitle="Views, clicks, shares and inquiries" />}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      contentStyle={s.content}
    >
      <View>
        <TabChips tabs={PERIOD_TABS} value={filters.preset} onChange={(preset) => set({ preset: preset as DatePreset })} />
        <Text variant="caption" style={s.range}>
          {rangeLabel(filters.from, filters.to)}
        </Text>
      </View>
      <View style={s.body}>
        <QueryView query={report} skeleton={<ReportSkeleton />}>
          {(data) => <ReportBody data={data} filters={filters} set={set} stale={report.isPlaceholderData || (report.isFetching && !refresh.refreshing)} failed={report.isError} />}
        </QueryView>
      </View>
    </Screen>
  );
}

function ReportBody({ data, filters, set, stale, failed }: { data: MineReport; filters: ReportFilters; set: (patch: Partial<ReportFilters>) => void; stale: boolean; failed: boolean }) {
  const s = useStyles();
  const router = useRouter();
  const compare = filters.compare;
  const sections = (data.facets.vertical ?? []).filter((v) => v.count > 0);
  const listings = data.facets.listing ?? [];
  const points = data.series.points ?? [];
  const metric = metricLabel(filters.metric);
  const pending = data.kpis.pending?.value ?? 0;
  const leads = data.breakdowns.visibleLeads ?? [];
  const table = data.table;

  const tile = (label: string, kpi: ReportKpi | undefined, decimals = 0) => (
    <View style={s.tileCell}>
      <StatTile label={label} value={figure(kpi?.value, decimals)} change={changePercent(kpi, compare)} />
      <Text variant="caption" style={s.tileNote}>
        {previousNote(kpi, compare, decimals) ?? ' '}
      </Text>
    </View>
  );

  return (
    <View style={[s.stack, stale && s.stale]} accessibilityState={{ busy: stale }}>
      {failed ? <Banner tone="warning" message="Could not refresh the report — showing the last figures loaded." /> : null}

      <Section title="Filters">
        {sections.length > 1 ? (
          <Select
            label="Section"
            value={filters.vertical[0] ?? ALL}
            options={[{ value: ALL, label: 'All sections' }, ...sections.map((v) => ({ value: v.value, label: VERTICAL_LABELS[v.value as ReportVertical] ?? v.label, description: `${v.count} ${v.count === 1 ? 'listing' : 'listings'}` }))]}
            onChange={(value) => set({ vertical: value ? [value as ReportVertical] : [], listing: null })}
          />
        ) : null}
        <Select
          label="Listing"
          value={filters.listing ?? ALL}
          searchable={listings.length > 8}
          options={[{ value: ALL, label: 'All listings' }, ...listings.map((l) => ({ value: l.value, label: l.label }))]}
          onChange={(value) => set({ listing: value || null })}
        />
        <SwitchRow label="Compare with the period before" description={compare ? rangeLabel(data.range.prevFrom, data.range.prevTo) : undefined} value={compare} onChange={(value) => set({ compare: value })} />
      </Section>

      <View style={s.tiles}>
        {tile('Views', data.kpis.views)}
        {tile('Clicks', data.kpis.clicks)}
        {tile('Shares', data.kpis.shares)}
        {tile('Inquiries', data.kpis.inquiries)}
        {tile('Inquiries / 100 views', data.kpis.per100, 1)}
        <View style={s.tileCell}>
          <StatTile label="Live listings" value={figure(data.kpis.live?.value)} />
          <Text variant="caption" style={s.tileNote}>
            {pending ? `${figure(pending)} waiting for review` : 'today'}
          </Text>
        </View>
      </View>

      <Section title={`${metric} by ${groupLabel(filters.groupBy)}`}>
        <View style={s.flush}>
          <TabChips tabs={METRIC_TABS} value={filters.metric} onChange={(key) => set({ metric: key })} />
        </View>
        <Select label="Group" value={filters.groupBy} options={GROUP_OPTIONS} onChange={(value) => set({ groupBy: value as GroupBy })} />
        {hasFigures(points, compare) ? (
          <ReportChart
            kind={data.series.kind}
            points={points}
            showPrevious={compare}
            names={[rangeLabel(data.range.from, data.range.to), rangeLabel(data.range.prevFrom, data.range.prevTo)]}
            summary={chartSummary({ metric: filters.metric, groupBy: filters.groupBy, kind: data.series.kind, points, showPrevious: compare })}
            unit={metric.toLowerCase()}
          />
        ) : (
          <Text color="muted" align="center" style={s.empty}>
            No {metric.toLowerCase()} in this period yet.
          </Text>
        )}
      </Section>

      <Section title="Per listing" hint={pageSummary(table)}>
        {table.total === 0 ? (
          <Text color="muted" align="center" style={s.empty}>
            No listings match these filters.
          </Text>
        ) : (
          <>
            <View style={s.sortRow}>
              <View style={s.sortSelect}>
                <Select label="Sort by" value={filters.sort} options={SORT_OPTIONS} onChange={(key) => set(key === filters.sort ? {} : { sort: key, dir: 'desc' })} />
              </View>
              <IconButton
                icon={filters.dir === 'asc' ? 'arrow-up' : 'arrow-down'}
                variant="tinted"
                accessibilityLabel={filters.dir === 'asc' ? 'Lowest first. Tap for highest first' : 'Highest first. Tap for lowest first'}
                onPress={() => set(sortPatch(filters, filters.sort))}
              />
            </View>
            <View>
              {table.rows.map((row, i) => (
                <ListingRow key={row.id} row={row} first={i === 0} onPress={filters.listing === row.id ? undefined : () => set({ listing: row.id })} />
              ))}
            </View>
            {filters.listing ? <Chip label="Show all listings" icon="close" onPress={() => set({ listing: null })} style={s.clear} /> : null}
            {table.pages > 1 ? (
              <View style={s.pager}>
                <IconButton icon="chevron-back" variant="surface" accessibilityLabel="Previous page" disabled={table.page <= 1} onPress={() => set({ page: table.page - 1 })} />
                <Text variant="label">
                  Page {table.page} of {table.pages}
                </Text>
                <IconButton icon="chevron-forward" variant="surface" accessibilityLabel="Next page" disabled={table.page >= table.pages} onPress={() => set({ page: table.page + 1 })} />
              </View>
            ) : null}
          </>
        )}
      </Section>

      {leads.length > 0 ? (
        <Section title="Inquiries shared with you" hint="StoneMarket's team handles every buyer first; these are the ones already passed to you.">
          <View>
            {leads.map((lead, i) => (
              <View key={lead.ref} style={[s.lead, i > 0 && s.divided]}>
                <View style={s.leadTexts}>
                  <Text variant="bodyStrong">{lead.ref}</Text>
                  <Text variant="caption" numberOfLines={1}>
                    {[lead.listing ?? lead.vertical, formatDate(lead.date)].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Badge label={lead.stage} tone="neutral" />
              </View>
            ))}
          </View>
          <Button label="Open inquiries" variant="secondary" onPress={() => router.push(href(sellerRoutes.inquiries()))} />
        </Section>
      ) : null}

      {data.notes.length > 0 ? (
        <View style={s.notes}>
          {data.notes.map((note) => (
            <Text key={note} variant="caption">
              • {note}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** One listing of the table: what it is, then its five figures. Tapping it narrows the report to that listing. */
function ListingRow({ row, first, onPress }: { row: ReportRow; first: boolean; onPress?: () => void }) {
  const s = useStyles();
  const cells: [string, string][] = [
    ['Views', figure(row.views)],
    ['Clicks', figure(row.clicks)],
    ['Shares', figure(row.shares)],
    ['Inquiries', figure(row.inquiries)],
    ['Per 100', figure(row.per100, 1)],
  ];
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${row.title}, ${row.vertical}, ${row.status}. ${cells.map(([label, value]) => `${label} ${value}`).join(', ')}`}
      accessibilityHint={onPress ? 'Shows only this listing' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [s.listing, !first && s.divided, pressed && s.pressed]}
    >
      <Text variant="bodyStrong" color={onPress ? 'brand' : 'ink'} numberOfLines={2}>
        {row.title}
      </Text>
      <Text variant="caption" numberOfLines={1}>
        {[row.ref, row.vertical, row.status].filter(Boolean).join(' · ')}
      </Text>
      <View style={s.cells}>
        {cells.map(([label, value]) => (
          <View key={label} style={s.cell}>
            <Text variant="label">{value}</Text>
            <Text variant="caption" numberOfLines={1}>
              {label}
            </Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

function ReportSkeleton() {
  const s = useStyles();
  return (
    <View style={s.stack} accessibilityLabel="Building your report" accessibilityRole="progressbar">
      <View style={s.tiles}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={s.tileCell}>
            <Skeleton height={84} radius={20} />
          </View>
        ))}
      </View>
      <Skeleton height={260} radius={20} />
      <Skeleton height={200} radius={20} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.sm, paddingBottom: t.spacing.huge },
  range: { paddingHorizontal: t.layout.screenPadding },
  body: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm },
  stack: { gap: t.spacing.xl },
  stale: { opacity: 0.6 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  tileCell: { flexGrow: 1, flexBasis: '45%', gap: t.spacing.xs },
  tileNote: { paddingHorizontal: t.spacing.xs },
  flush: { marginHorizontal: -t.spacing.lg, marginVertical: -t.spacing.sm },
  empty: { paddingVertical: t.spacing.xxl },
  sortRow: { flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing.sm },
  sortSelect: { flex: 1 },
  listing: { gap: 2, paddingVertical: t.spacing.md, minHeight: 44 },
  divided: { borderTopWidth: 1, borderTopColor: t.colors.line },
  pressed: { opacity: 0.7 },
  cells: { flexDirection: 'row', gap: t.spacing.sm, marginTop: t.spacing.xs },
  cell: { flex: 1 },
  clear: { alignSelf: 'flex-start' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.spacing.lg },
  lead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, paddingVertical: t.spacing.sm, minHeight: 44 },
  leadTexts: { flex: 1, gap: 2 },
  notes: { gap: t.spacing.xs },
}));
