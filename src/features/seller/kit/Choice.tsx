import { Pressable, Switch, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { makeStyles, useTheme } from '@/theme';
import { Chip, Field, Icon, Text } from '@/ui';

export interface ChoiceOption<V extends string = string> {
  value: V;
  label: string;
}

export interface ChoiceChipsProps<V extends string = string> {
  label?: string;
  hint?: string;
  error?: string | null;
  optional?: boolean;
  options: readonly ChoiceOption<V>[];
  value: V | null;
  onChange: (value: V | null) => void;
  /** Tapping the selected chip clears it (optional fields). */
  clearable?: boolean;
  disabled?: boolean;
}

/** One-of-a-few as wrapping chips (finish, condition, price type). More than ~8 options → use `Select`. */
export function ChoiceChips<V extends string = string>({ label, hint, error, optional, options, value, onChange, clearable, disabled }: ChoiceChipsProps<V>) {
  const s = useStyles();
  return (
    <Field label={label} hint={hint} error={error} optional={optional}>
      <View style={s.wrap} accessibilityRole="radiogroup">
        {options.map((o) => (
          <Chip
            key={o.value}
            label={o.label}
            selected={o.value === value}
            disabled={disabled}
            onPress={() => onChange(o.value === value ? (clearable ? null : o.value) : o.value)}
          />
        ))}
      </View>
    </Field>
  );
}

export interface MultiChipsProps<V extends string = string> {
  label?: string;
  hint?: string;
  error?: string | null;
  optional?: boolean;
  options: readonly ChoiceOption<V>[];
  value: readonly V[];
  onChange: (value: V[]) => void;
  /** Most that may be ticked. */
  max?: number;
  disabled?: boolean;
}

/** Any-of as wrapping chips (applications, size ranges, specialities). Keeps the options' order. */
export function MultiChips<V extends string = string>({ label, hint, error, optional, options, value, onChange, max, disabled }: MultiChipsProps<V>) {
  const s = useStyles();
  const toggle = (v: V) => {
    const has = value.includes(v);
    if (!has && max !== undefined && value.length >= max) return;
    const next = has ? value.filter((x) => x !== v) : [...value, v];
    onChange(options.map((o) => o.value).filter((x) => next.includes(x)));
  };
  return (
    <Field label={label} hint={hint} error={error} optional={optional}>
      <View style={s.wrap}>
        {options.map((o) => (
          <Chip key={o.value} label={o.label} selected={value.includes(o.value)} disabled={disabled} onPress={() => toggle(o.value)} />
        ))}
      </View>
    </Field>
  );
}

export interface CheckRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  error?: string | null;
}

/** A checkbox with its sentence ("I have read and agree to…"). */
export function CheckRow({ label, description, checked, onChange, disabled, error }: CheckRowProps) {
  const s = useStyles();
  return (
    <View style={s.checkWrap}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled: !!disabled }}
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => {
          haptic('selection');
          onChange(!checked);
        }}
        style={({ pressed }) => [s.checkRow, !!error && s.checkRowError, pressed && s.pressed, disabled && s.disabled]}
      >
        <View style={[s.box, checked && s.boxOn]}>{checked ? <Icon name="checkmark" size={16} color="onBrand" /> : null}</View>
        <View style={s.checkTexts}>
          <Text variant="bodyStrong">{label}</Text>
          {description ? <Text variant="caption">{description}</Text> : null}
        </View>
      </Pressable>
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export interface SwitchRowProps {
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

/** A setting with a switch on the right. */
export function SwitchRow({ label, description, value, onChange, disabled }: SwitchRowProps) {
  const s = useStyles();
  const t = useTheme();
  return (
    <View style={[s.switchRow, disabled && s.disabled]}>
      <View style={s.checkTexts}>
        <Text variant="bodyStrong">{label}</Text>
        {description ? <Text variant="caption">{description}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        onValueChange={(v) => {
          haptic('selection');
          onChange(v);
        }}
        trackColor={{ true: t.colors.brand, false: t.colors.lineStrong }}
        thumbColor={t.colors.white}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  checkWrap: { gap: t.spacing.xs },
  checkRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radii.md,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  checkRowError: { borderColor: t.colors.danger },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  disabled: { opacity: 0.5 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: t.colors.lineStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surface },
  boxOn: { backgroundColor: t.colors.brand, borderColor: t.colors.brand },
  checkTexts: { flex: 1, gap: 2 },
  switchRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
}));
