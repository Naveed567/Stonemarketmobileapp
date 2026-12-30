/**
 * Seller report — pure helpers (tested): the filter state (through the shared
 * URL ⇄ filter model, so the app and the web console mean the same thing),
 * the chart scale (bars are plain `View`s sized from these fractions) and the
 * sentences a screen reader gets instead of the chart.
 */
import { DATE_PRESETS, GROUP_LABELS, PRESET_LABELS, REPORTS, dayLabel, filtersToQuery, parseReportQuery, type DatePreset, type GroupBy, type ReportFilters } from '@shared/reports';

import type { ReportKpi, ReportPoint } from './types';

export const MINE = REPORTS.mine;

/** The app offers the fixed periods; a custom from / to range is on the web console. */
export const PERIOD_OPTIONS: readonly { value: DatePreset; label: string }[] = DATE_PRESETS.filter((p) => p !== 'custom').map((p) => ({ value: p, label: PRESET_LABELS[p] }));

export const METRIC_OPTIONS: readonly { value: string; label: string }[] = MINE.metrics.map((m) => ({ value: m.key, label: m.label }));

/** "By day", "By section" … (the report calls a product line a section). */
export const groupLabel = (g: GroupBy): string => (g === 'vertical' ? 'section' : GROUP_LABELS[g].toLowerCase());
export const GROUP_OPTIONS: readonly { value: GroupBy; label: string }[] = MINE.groupBys.map((g) => ({ value: g, label: `By ${groupLabel(g)}` }));

export const SORT_OPTIONS: readonly { value: string; label: string }[] = MINE.columns.filter((c) => c.sortable).map((c) => ({ value: c.key, label: c.label }));

export const metricLabel = (key: string): string => MINE.metrics.find((m) => m.key === key)?.label ?? MINE.metrics[0]!.label;

/** The default report: last 30 days, compared with the 30 days before, views by day. */
export const initialFilters = (now: Date): ReportFilters => parseReportQuery('mine', '', now).filters;

/**
 * Filters after a change. Goes through the query string like the web console
 * does: dates follow the period, the chart bucket falls back to the one that
 * suits the new range, and the table returns to page 1 (unless `page` is the change).
 */
export const patchFilters = (filters: ReportFilters, patch: Partial<ReportFilters>, now: Date): ReportFilters =>
  parseReportQuery('mine', filtersToQuery({ ...filters, page: 1, ...patch }), now).filters;

/** Tapping a column: the active one flips direction, another one starts from the highest. */
export const sortPatch = (filters: Pick<ReportFilters, 'sort' | 'dir'>, key: string): Pick<ReportFilters, 'sort' | 'dir'> => ({
  sort: key,
  dir: filters.sort === key && filters.dir === 'desc' ? 'asc' : 'desc',
});

/** "10 Dec 2026 – 8 Jan 2027" */
export const rangeLabel = (from: string, to: string): string => (from === to ? dayLabel(from) : `${dayLabel(from)} – ${dayLabel(to)}`);

const group = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "1,250" · "4.5" (one decimal for rates) · "—" when the API has no figure. */
export const figure = (n: number | null | undefined, decimals = 0): string => {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  const fixed = n.toFixed(decimals);
  const [whole, frac] = fixed.split('.');
  const sign = whole!.startsWith('-') ? '-' : '';
  const body = group(Number(whole!.replace('-', '')));
  return frac && Number(frac) !== 0 ? `${sign}${body}.${frac}` : `${sign}${body}`;
};

/** A KPI's change in percent for a tile; null when there is nothing to compare with. */
export const changePercent = (kpi: ReportKpi | null | undefined, compare: boolean): number | null => {
  if (!compare || !kpi || kpi.previous == null || kpi.change == null || !Number.isFinite(kpi.change)) return null;
  return Math.round(kpi.change * 100);
};

/** The line under a tile: "vs 120 before" · "new — 0 before" · null. */
export const previousNote = (kpi: ReportKpi | null | undefined, compare: boolean, decimals = 0): string | null => {
  if (!compare || !kpi || kpi.previous == null) return null;
  return kpi.change == null ? `New — ${figure(kpi.previous, decimals)} before` : `${figure(kpi.previous, decimals)} before`;
};

/* ---------------- chart scale ---------------- */

/** The next "round" number at or above `n` (1, 2, 5 × 10ⁿ) — the top of the chart. Never below 1. */
export const niceCeil = (n: number): number => {
  if (!Number.isFinite(n) || n <= 1) return 1;
  const pow = 10 ** Math.floor(Math.log10(n));
  const unit = n / pow;
  const step = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10;
  return step * pow;
};

/** Share of the chart's height / width a value takes: 0 – 1, and a non-zero value is never invisible. */
export const barFraction = (value: number | null | undefined, max: number, min = 0.02): number => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || max <= 0) return 0;
  return Math.min(1, Math.max(min, value / max));
};

export interface ChartBar {
  key: string;
  label: string;
  value: number;
  previous: number | null;
  /** 0 – 1 of the chart's size. */
  fraction: number;
  previousFraction: number;
}

export interface ChartScale {
  /** Top of the scale (a round number ≥ every bar). */
  max: number;
  /** Axis marks, top to bottom: max, half, 0. */
  ticks: number[];
  bars: ChartBar[];
}

const num = (v: number | null | undefined): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** Bars sized against one shared scale (the previous period uses it too, so the two compare by eye). */
export const chartScale = (points: readonly ReportPoint[], showPrevious: boolean): ChartScale => {
  const top = points.reduce((m, p) => Math.max(m, num(p.value), showPrevious ? num(p.previous) : 0), 0);
  const max = niceCeil(top);
  return {
    max,
    ticks: [max, max / 2, 0],
    bars: points.map((p) => ({
      key: p.key,
      label: p.label,
      value: num(p.value),
      previous: showPrevious && p.previous != null ? num(p.previous) : null,
      fraction: barFraction(p.value, max),
      previousFraction: showPrevious ? barFraction(p.previous, max) : 0,
    })),
  };
};

/** Is there anything to draw? */
export const hasFigures = (points: readonly ReportPoint[], showPrevious: boolean): boolean => points.some((p) => num(p.value) > 0 || (showPrevious && num(p.previous) > 0));

/** Show every n-th label under the columns so they never overlap (first and last always show). */
export const labelStep = (count: number, maxLabels = 6): number => Math.max(1, Math.ceil(count / Math.max(1, maxLabels)));
export const showsLabel = (index: number, count: number, step: number): boolean => index === count - 1 || (index % step === 0 && count - 1 - index >= step);

/** "w/c 8 Dec" → "8 Dec" under a narrow column; other labels stay. */
export const axisLabel = (label: string): string => label.replace(/^w\/c\s+/, '');

/**
 * What the chart says, as text — its accessibility label and the caption under it.
 * "Views by day: 1,250 in total. Highest: 96 on 5 Dec. Period before: 1,010."
 */
export const chartSummary = (input: { metric: string; groupBy: GroupBy; kind: 'time' | 'group'; points: readonly ReportPoint[]; showPrevious: boolean }): string => {
  const name = metricLabel(input.metric);
  const head = `${name} by ${groupLabel(input.groupBy)}`;
  const total = input.points.reduce((sum, p) => sum + num(p.value), 0);
  if (!input.points.length || total === 0) return `${head}: no ${name.toLowerCase()} in this period yet.`;
  const best = input.points.reduce((a, b) => (num(b.value) > num(a.value) ? b : a));
  const parts = [`${head}: ${figure(total)} in total.`, `Highest: ${figure(num(best.value))} ${input.kind === 'time' ? 'on' : 'for'} ${best.label}.`];
  if (input.showPrevious && input.points.some((p) => p.previous != null)) {
    parts.push(`Period before: ${figure(input.points.reduce((sum, p) => sum + num(p.previous), 0))}.`);
  }
  return parts.join(' ');
};

/** "Showing 1–50 of 132 listings" */
export const pageSummary = (table: { total: number; page: number; pageSize: number }): string => {
  if (table.total <= 0) return 'No listings';
  const first = (table.page - 1) * table.pageSize + 1;
  const last = Math.min(table.total, table.page * table.pageSize);
  return `Showing ${figure(first)}–${figure(last)} of ${figure(table.total)} ${table.total === 1 ? 'listing' : 'listings'}`;
};
