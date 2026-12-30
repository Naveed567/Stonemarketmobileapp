import { Pressable, ScrollView, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { makeStyles } from '@/theme';
import { Icon, Text } from '@/ui';
import { ONBOARDING_STEP_LABELS, type OnboardingState } from '@shared/seller-schema/onboarding';

import { WIZARD_STEPS, stepStateOf, type WizardStep } from '../model';

/** "43% done · 3 of 7 steps" with a bar — the API's own numbers. */
export function WizardProgress({ state }: { state: OnboardingState }) {
  const s = useStyles();
  const done = state.steps.filter((x) => x.status === 'done').length;
  const percent = Math.max(0, Math.min(100, state.percent));
  return (
    <View style={s.progress} accessible accessibilityRole="progressbar" accessibilityLabel={`Application ${percent} percent complete`} accessibilityValue={{ min: 0, max: 100, now: percent }}>
      <View style={s.progressTexts}>
        <Text variant="label">{percent}% done</Text>
        <Text variant="caption">
          {done} of {state.steps.length} steps
        </Text>
      </View>
      <View style={s.track}>
        <View style={[s.fill, { width: `${Math.max(4, percent)}%` }]} />
      </View>
    </View>
  );
}

export interface StepChipsProps {
  state: OnboardingState;
  current: WizardStep;
  onSelect: (step: WizardStep) => void;
}

/** The five wizard steps as a row of numbered pills (a tick once the step is done). */
export function StepChips({ state, current, onSelect }: StepChipsProps) {
  const s = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.scroll} contentContainerStyle={s.row} accessibilityRole="tablist">
      {WIZARD_STEPS.map((key, i) => {
        const status = stepStateOf(state, key)?.status;
        const on = key === current;
        const done = status === 'done';
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={`Step ${i + 1}: ${ONBOARDING_STEP_LABELS[key]}${done ? ', done' : status === 'blocked' ? ', not approved' : ''}`}
            accessibilityState={{ selected: on }}
            onPress={() => {
              haptic('selection');
              onSelect(key);
            }}
            style={({ pressed }) => [s.chip, on && s.chipOn, pressed && s.pressed]}
          >
            <View style={[s.dot, on ? s.dotOn : done ? s.dotDone : status === 'blocked' ? s.dotBlocked : null]}>
              {done && !on ? (
                <Icon name="checkmark" size={13} color="onBrand" />
              ) : (
                <Text variant="caption" color={on ? 'onBrand' : status === 'blocked' ? 'danger' : 'muted'}>
                  {i + 1}
                </Text>
              )}
            </View>
            <Text variant="label" color={on ? 'onBrand' : 'ink'}>
              {ONBOARDING_STEP_LABELS[key]}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  progress: { gap: t.spacing.sm },
  progressTexts: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  track: { height: 8, borderRadius: 4, backgroundColor: t.colors.surfaceAlt, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: t.colors.brand },
  scroll: { marginHorizontal: -t.layout.screenPadding, flexGrow: 0 },
  row: { gap: t.spacing.sm, paddingHorizontal: t.layout.screenPadding },
  chip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radii.pill,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  chipOn: { backgroundColor: t.colors.brand, borderColor: t.colors.brand },
  pressed: { opacity: 0.8 },
  dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  dotOn: { backgroundColor: t.colors.brandPressed },
  dotDone: { backgroundColor: t.colors.brand },
  dotBlocked: { backgroundColor: t.colors.dangerTint },
}));
