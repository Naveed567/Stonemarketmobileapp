import { View } from 'react-native';

import { makeStyles } from '@/theme';
import { Icon, Text } from '@/ui';

import { bookingExitNote, bookingRail, bookingStatusLabel } from '../model';
import type { BuyerBooking } from '../types';

/** Compact tracker of a list card: one segment per pipeline step. An exit (cancelled / disputed) shows nothing — its badge says it. */
export function BookingProgressBar({ status }: { status: string }) {
  const s = useStyles();
  const steps = bookingRail(status);
  if (!steps) return null;
  const at = steps.filter((step) => step.state !== 'todo').length;
  return (
    <View style={s.bar} accessible accessibilityRole="progressbar" accessibilityLabel={`${bookingStatusLabel(status)}, step ${at} of ${steps.length}`} accessibilityValue={{ min: 0, max: steps.length, now: at }}>
      {steps.map((step) => (
        <View key={step.status} style={[s.segment, step.state !== 'todo' && s.segmentOn]} />
      ))}
    </View>
  );
}

/** The booking pipeline of the detail screen: done steps ticked, the current one highlighted; an exit shows its note instead. */
export function BookingSteps({ booking }: { booking: Pick<BuyerBooking, 'status' | 'cancelReason'> }) {
  const s = useStyles();
  const steps = bookingRail(booking.status);
  const exit = bookingExitNote(booking);
  if (exit) {
    const disputed = booking.status === 'disputed';
    return (
      <View style={[s.exit, disputed && s.exitDanger]} accessibilityRole="alert">
        <Icon name={disputed ? 'alert-circle-outline' : 'close-circle-outline'} size={20} color={disputed ? 'danger' : 'muted'} />
        <Text variant="bodyStrong" color={disputed ? 'danger' : 'muted'} style={s.flex}>
          {exit}
        </Text>
      </View>
    );
  }
  if (!steps) return null;
  return (
    <View>
      {steps.map((step, i) => (
        <View key={step.status} style={s.step} accessible accessibilityLabel={`${step.label}: ${step.state === 'done' ? 'done' : step.state === 'current' ? 'current step' : 'not yet'}`}>
          <View style={s.rail}>
            <View style={[s.dot, step.state === 'done' && s.dotDone, step.state === 'current' && s.dotCurrent]}>
              {step.state === 'done' ? (
                <Icon name="checkmark" size={13} color="onBrand" />
              ) : (
                <Text variant="caption" color={step.state === 'current' ? 'onBrand' : 'subtle'} style={s.dotText}>
                  {i + 1}
                </Text>
              )}
            </View>
            {i < steps.length - 1 ? <View style={[s.line, step.state === 'done' && s.lineDone]} /> : null}
          </View>
          <Text variant={step.state === 'current' ? 'bodyStrong' : 'body'} color={step.state === 'todo' ? 'subtle' : step.state === 'current' ? 'brand' : 'ink'} style={s.stepLabel}>
            {step.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const DOT = 24;

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  bar: { flexDirection: 'row', gap: t.spacing.xs },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: t.colors.surfaceAlt },
  segmentOn: { backgroundColor: t.colors.brand },
  exit: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, padding: t.spacing.md, borderRadius: t.radii.md, backgroundColor: t.colors.surfaceAlt },
  exitDanger: { backgroundColor: t.colors.dangerTint },
  step: { flexDirection: 'row', gap: t.spacing.md, minHeight: 36 },
  rail: { width: DOT, alignItems: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  dotDone: { backgroundColor: t.colors.brand },
  dotCurrent: { backgroundColor: t.colors.brand, borderWidth: 3, borderColor: t.colors.brandTint },
  dotText: { fontFamily: t.fonts.semibold, fontSize: 11, lineHeight: 14 },
  line: { flex: 1, width: 2, minHeight: 10, backgroundColor: t.colors.line },
  lineDone: { backgroundColor: t.colors.brand },
  stepLabel: { flex: 1, paddingTop: 1, paddingBottom: t.spacing.sm + 2 },
}));
