import { filtersToQuery } from '@shared/reports';

import {
  GROUP_OPTIONS,
  PERIOD_OPTIONS,
  SORT_OPTIONS,
  axisLabel,
  barFraction,
  changePercent,
  chartScale,
  chartSummary,
  figure,
  hasFigures,
  initialFilters,
  labelStep,
  niceCeil,
  pageSummary,
  patchFilters,
  previousNote,
  rangeLabel,
  showsLabel,
  sortPatch,
} from './model';

/** 10 Dec 2026, 15:00 in Pakistan. */
const NOW = new Date('2026-12-10T10:00:00.000Z');

describe('report filters', () => {
  it('starts on the last 30 Pakistan days, compared, views by day', () => {
    const f = initialFilters(NOW);
    expect(f).toMatchObject({ report: 'mine', preset: '30d', from: '2026-11-11', to: '2026-12-10', compare: true, groupBy: 'day', metric: 'views', sort: 'views', dir: 'desc', page: 1 });
    expect(filtersToQuery(f)).toBe('');
  });

  it('uses the Pakistan day, not the UTC one', () => {
    expect(initialFilters(new Date('2026-12-10T20:30:00.000Z')).to).toBe('2026-12-11');
  });

  it('moves the dates and the chart bucket with the period', () => {
    const year = patchFilters(initialFilters(NOW), { preset: 'this_year' }, NOW);
    expect(year).toMatchObject({ preset: 'this_year', from: '2026-01-01', to: '2026-12-10', groupBy: 'month' });
    const week = patchFilters(year, { preset: '7d' }, NOW);
    expect(week).toMatchObject({ from: '2026-12-04', to: '2026-12-10', groupBy: 'day' });
    expect(filtersToQuery(week)).toBe('preset=7d');
  });

  it('keeps a chosen group that is not a time bucket', () => {
    const bySection = patchFilters(initialFilters(NOW), { groupBy: 'vertical' }, NOW);
    expect(patchFilters(bySection, { preset: '90d' }, NOW).groupBy).toBe('vertical');
  });

  it('returns to page 1 on any change but a page change', () => {
    const page3 = patchFilters(initialFilters(NOW), { page: 3 }, NOW);
    expect(page3.page).toBe(3);
    expect(patchFilters(page3, { metric: 'inquiries' }, NOW)).toMatchObject({ page: 1, metric: 'inquiries' });
    expect(patchFilters(page3, { compare: false }, NOW)).toMatchObject({ page: 1, compare: false });
  });

  it('filters by section and listing, and drops what the report does not know', () => {
    const f = patchFilters(initialFilters(NOW), { vertical: ['machinery'], listing: 'a'.repeat(24) }, NOW);
    expect(filtersToQuery(f)).toBe(`vertical=machinery&listing=${'a'.repeat(24)}`);
    expect(patchFilters(f, { metric: 'nonsense' }, NOW).metric).toBe('views');
  });

  it('flips the direction of the active sort column only', () => {
    expect(sortPatch({ sort: 'views', dir: 'desc' }, 'views')).toEqual({ sort: 'views', dir: 'asc' });
    expect(sortPatch({ sort: 'views', dir: 'asc' }, 'views')).toEqual({ sort: 'views', dir: 'desc' });
    expect(sortPatch({ sort: 'views', dir: 'asc' }, 'inquiries')).toEqual({ sort: 'inquiries', dir: 'desc' });
  });

  it('offers the fixed periods, the report groups and the sortable columns', () => {
    expect(PERIOD_OPTIONS.map((p) => p.value)).toEqual(['today', '7d', '30d', '90d', 'this_month', 'last_month', 'this_year']);
    expect(GROUP_OPTIONS.map((g) => g.label)).toEqual(['By day', 'By week', 'By month', 'By section', 'By listing']);
    expect(SORT_OPTIONS.map((c) => c.value)).toContain('per100');
  });
});

describe('figures', () => {
  it('groups thousands and keeps one decimal only when it says something', () => {
    expect(figure(1250)).toBe('1,250');
    expect(figure(4.5, 1)).toBe('4.5');
    expect(figure(12, 1)).toBe('12');
    expect(figure(1234.56, 1)).toBe('1,234.6');
    expect(figure(null)).toBe('—');
    expect(figure(undefined)).toBe('—');
  });

  it('labels a range', () => {
    expect(rangeLabel('2026-11-11', '2026-12-10')).toBe('11 Nov 2026 – 10 Dec 2026');
    expect(rangeLabel('2026-12-10', '2026-12-10')).toBe('10 Dec 2026');
  });

  it('turns the change fraction into a percent, only when compared', () => {
    expect(changePercent({ value: 125, previous: 100, change: 0.25 }, true)).toBe(25);
    expect(changePercent({ value: 50, previous: 100, change: -0.5 }, true)).toBe(-50);
    expect(changePercent({ value: 125, previous: 100, change: 0.25 }, false)).toBeNull();
    expect(changePercent({ value: 5, previous: 0, change: null }, true)).toBeNull();
    expect(changePercent({ value: 5, previous: null, change: null }, true)).toBeNull();
    expect(changePercent(undefined, true)).toBeNull();
  });

  it('says what came before', () => {
    expect(previousNote({ value: 125, previous: 100, change: 0.25 }, true)).toBe('100 before');
    expect(previousNote({ value: 5, previous: 0, change: null }, true)).toBe('New — 0 before');
    expect(previousNote({ value: 5, previous: null, change: null }, true)).toBeNull();
    expect(previousNote({ value: 125, previous: 100, change: 0.25 }, false)).toBeNull();
  });

  it('summarises a table page', () => {
    expect(pageSummary({ total: 132, page: 1, pageSize: 50 })).toBe('Showing 1–50 of 132 listings');
    expect(pageSummary({ total: 132, page: 3, pageSize: 50 })).toBe('Showing 101–132 of 132 listings');
    expect(pageSummary({ total: 1, page: 1, pageSize: 50 })).toBe('Showing 1–1 of 1 listing');
    expect(pageSummary({ total: 0, page: 1, pageSize: 50 })).toBe('No listings');
  });
});

describe('chart scale', () => {
  it('rounds the top of the scale up to 1, 2 or 5 × 10ⁿ', () => {
    expect([0, 0.4, 1, 2, 3, 5, 7, 10, 11, 96, 100, 101, 1250].map(niceCeil)).toEqual([1, 1, 1, 2, 5, 5, 10, 10, 20, 100, 100, 200, 2000]);
    expect(niceCeil(Number.NaN)).toBe(1);
  });

  it('sizes a bar as a share of the scale and never hides a real figure', () => {
    expect(barFraction(50, 100)).toBe(0.5);
    expect(barFraction(100, 100)).toBe(1);
    expect(barFraction(150, 100)).toBe(1);
    expect(barFraction(1, 2000)).toBe(0.02);
    expect(barFraction(0, 100)).toBe(0);
    expect(barFraction(null, 100)).toBe(0);
    expect(barFraction(-4, 100)).toBe(0);
    expect(barFraction(5, 0)).toBe(0);
  });

  const points = [
    { key: '2026-12-08', label: '8 Dec', value: 40, previous: 96 },
    { key: '2026-12-09', label: '9 Dec', value: 80, previous: 10 },
    { key: '2026-12-10', label: '10 Dec', value: 0, previous: null },
  ];

  it('shares one scale between this period and the one before', () => {
    const scale = chartScale(points, true);
    expect(scale.max).toBe(100);
    expect(scale.ticks).toEqual([100, 50, 0]);
    expect(scale.bars.map((b) => b.fraction)).toEqual([0.4, 0.8, 0]);
    expect(scale.bars.map((b) => b.previousFraction)).toEqual([0.96, 0.1, 0]);
    expect(scale.bars[2]!.previous).toBeNull();
  });

  it('ignores the period before when it is not shown', () => {
    const scale = chartScale(points, false);
    expect(scale.max).toBe(100);
    expect(chartScale([{ key: 'a', label: 'A', value: 4, previous: 900 }], false).max).toBe(5);
    expect(scale.bars.every((b) => b.previous === null && b.previousFraction === 0)).toBe(true);
  });

  it('copes with an empty series', () => {
    expect(chartScale([], true)).toEqual({ max: 1, ticks: [1, 0.5, 0], bars: [] });
    expect(hasFigures([], true)).toBe(false);
    expect(hasFigures([{ key: 'a', label: 'A', value: 0, previous: 3 }], true)).toBe(true);
    expect(hasFigures([{ key: 'a', label: 'A', value: 0, previous: 3 }], false)).toBe(false);
  });

  it('thins the labels under the columns', () => {
    expect(labelStep(7)).toBe(2);
    expect(labelStep(5)).toBe(1);
    expect(labelStep(30)).toBe(5);
    expect(labelStep(0)).toBe(1);
    const shown = Array.from({ length: 30 }, (_, i) => i).filter((i) => showsLabel(i, 30, 5));
    expect(shown).toEqual([0, 5, 10, 15, 20, 29]);
    expect(Array.from({ length: 5 }, (_, i) => i).filter((i) => showsLabel(i, 5, 1))).toEqual([0, 1, 2, 3, 4]);
    expect(axisLabel('w/c 8 Dec')).toBe('8 Dec');
    expect(axisLabel('Dec 2026')).toBe('Dec 2026');
  });

  it('says the chart in words', () => {
    expect(chartSummary({ metric: 'views', groupBy: 'day', kind: 'time', points, showPrevious: true })).toBe('Views by day: 120 in total. Highest: 80 on 9 Dec. Period before: 106.');
    expect(chartSummary({ metric: 'views', groupBy: 'day', kind: 'time', points, showPrevious: false })).toBe('Views by day: 120 in total. Highest: 80 on 9 Dec.');
    expect(chartSummary({ metric: 'inquiries', groupBy: 'vertical', kind: 'group', points: [{ key: 'stone', label: 'Stone', value: 7 }], showPrevious: true })).toBe(
      'Inquiries by section: 7 in total. Highest: 7 for Stone.',
    );
    expect(chartSummary({ metric: 'shares', groupBy: 'week', kind: 'time', points: [], showPrevious: true })).toBe('Shares by week: no shares in this period yet.');
  });
});
