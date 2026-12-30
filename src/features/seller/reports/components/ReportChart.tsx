import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { makeStyles } from '@/theme';
import { Text } from '@/ui';

import { axisLabel, chartScale, figure, labelStep, showsLabel, type ChartBar } from '../model';
import type { ReportPoint } from '../types';

export interface ReportChartProps {
  /** `time` = columns (days / weeks / months), `group` = horizontal bars (sections / listings). */
  kind: 'time' | 'group';
  points: readonly ReportPoint[];
  /** Draw the period before next to each bar. */
  showPrevious: boolean;
  /** Legend names: [this period, the period before]. */
  names: readonly [string, string];
  /** The chart in words — read out instead of the bars and shown under them. */
  summary: string;
  /** What one unit is called ("views"). */
  unit: string;
}

const PLOT_HEIGHT = 168;
/** More columns than this scroll sideways instead of shrinking further. */
const FIT_COLUMNS = 32;
const SCROLL_COLUMN = 18;

/**
 * The report chart, drawn with plain `View`s (no SVG library in the app):
 * every bar's size is a fraction from `chartScale`. Screen readers get one
 * element with the summary sentence; tapping a bar shows its exact figure.
 */
export function ReportChart({ kind, points, showPrevious, names, summary, unit }: ReportChartProps) {
  const s = useStyles();
  const scale = chartScale(points, showPrevious);
  const [picked, setPicked] = useState<string | null>(null);
  const active = scale.bars.find((b) => b.key === picked) ?? null;
  const detail = active
    ? `${active.label}: ${figure(active.value)} ${unit}${active.previous !== null ? ` · ${figure(active.previous)} in the period before` : ''}`
    : kind === 'time'
      ? 'Tap a bar to see its figure.'
      : null;

  return (
    <View style={s.root}>
      <View accessible accessibilityRole="image" accessibilityLabel={summary}>
        {kind === 'time' ? (
          <Columns bars={scale.bars} ticks={scale.ticks} picked={picked} onPick={setPicked} showPrevious={showPrevious} />
        ) : (
          <Rows bars={scale.bars} showPrevious={showPrevious} />
        )}
      </View>
      {showPrevious ? (
        <View style={s.legend}>
          <View style={s.legendItem}>
            <View style={[s.swatch, s.fill]} />
            <Text variant="caption" style={s.legendText}>
              {names[0]}
            </Text>
          </View>
          <View style={s.legendItem}>
            <View style={[s.swatch, s.fillPrevious]} />
            <Text variant="caption" style={s.legendText}>
              {names[1]}
            </Text>
          </View>
        </View>
      ) : null}
      {detail ? (
        <Text variant="label" color={active ? 'ink' : 'muted'} accessibilityLiveRegion="polite">
          {detail}
        </Text>
      ) : null}
      <Text variant="caption">{summary}</Text>
    </View>
  );
}

function Columns({ bars, ticks, picked, onPick, showPrevious }: { bars: readonly ChartBar[]; ticks: readonly number[]; picked: string | null; onPick: (key: string | null) => void; showPrevious: boolean }) {
  const s = useStyles();
  const scrolls = bars.length > FIT_COLUMNS;
  // a scrolling chart has room for a label every fourth column
  const step = scrolls ? 4 : labelStep(bars.length);
  const width = scrolls ? bars.length * SCROLL_COLUMN : undefined;

  const plot = (
    <View style={width ? { width } : s.fit}>
      <View style={s.plot}>
        <View style={[s.grid, s.gridTop]} />
        <View style={[s.grid, s.gridMid]} />
        {bars.map((bar) => {
          const on = bar.key === picked;
          return (
            <Pressable key={bar.key} accessible={false} onPress={() => onPick(on ? null : bar.key)} style={[s.column, on && s.columnOn]}>
              {showPrevious ? <View style={[s.bar, s.fillPrevious, { height: bar.previousFraction * PLOT_HEIGHT }]} /> : null}
              <View style={[s.bar, s.fill, on && s.fillOn, { height: bar.fraction * PLOT_HEIGHT }]} />
            </Pressable>
          );
        })}
      </View>
      <View style={s.labels}>
        {bars
          .filter((_, i) => showsLabel(i, bars.length, step))
          .map((bar) => (
            <Text key={bar.key} variant="caption" numberOfLines={1}>
              {axisLabel(bar.label)}
            </Text>
          ))}
      </View>
    </View>
  );

  return (
    <View style={s.chart}>
      <View style={s.axis}>
        {ticks.map((tick, i) => (
          <Text key={i} variant="caption" align="right" numberOfLines={1}>
            {figure(tick, tick % 1 === 0 ? 0 : 1)}
          </Text>
        ))}
      </View>
      {scrolls ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.fit}>
          {plot}
        </ScrollView>
      ) : (
        plot
      )}
    </View>
  );
}

function Rows({ bars, showPrevious }: { bars: readonly ChartBar[]; showPrevious: boolean }) {
  const s = useStyles();
  return (
    <View style={s.rows}>
      {bars.map((bar) => (
        <View key={bar.key} style={s.row}>
          <View style={s.rowHead}>
            <Text variant="label" numberOfLines={1} style={s.rowLabel}>
              {bar.label}
            </Text>
            <Text variant="label">
              {figure(bar.value)}
              {bar.previous !== null ? (
                <Text variant="caption">
                  {'  '}
                  {figure(bar.previous)} before
                </Text>
              ) : null}
            </Text>
          </View>
          <View style={s.track}>
            <View style={[s.trackBar, s.fill, { width: `${bar.fraction * 100}%` }]} />
          </View>
          {showPrevious ? (
            <View style={s.trackThin}>
              <View style={[s.trackBar, s.fillPrevious, { width: `${bar.previousFraction * 100}%` }]} />
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.md },
  chart: { flexDirection: 'row', gap: t.spacing.sm },
  axis: { width: 36, height: PLOT_HEIGHT, justifyContent: 'space-between' },
  fit: { flex: 1 },
  plot: { height: PLOT_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: t.colors.lineStrong },
  grid: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: t.colors.line },
  gridTop: { top: 0 },
  gridMid: { top: PLOT_HEIGHT / 2 },
  column: { flex: 1, height: PLOT_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 1, paddingHorizontal: 1 },
  columnOn: { backgroundColor: t.colors.brandTint },
  bar: { flex: 1, maxWidth: 22, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  fill: { backgroundColor: t.colors.brand },
  fillOn: { backgroundColor: t.colors.brandDark },
  fillPrevious: { backgroundColor: t.colors.lineStrong },
  labels: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: t.spacing.xs },
  legend: { gap: t.spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  legendText: { flex: 1 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  rows: { gap: t.spacing.md },
  row: { gap: t.spacing.xs },
  rowHead: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.md },
  rowLabel: { flex: 1 },
  track: { height: 12, borderRadius: 6, backgroundColor: t.colors.surfaceAlt, overflow: 'hidden' },
  trackThin: { height: 6, borderRadius: 3, backgroundColor: t.colors.surfaceAlt, overflow: 'hidden' },
  trackBar: { height: '100%', borderRadius: 6 },
}));
