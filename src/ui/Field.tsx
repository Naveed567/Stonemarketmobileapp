import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '@/theme';

import { Text } from './Text';

export interface FieldProps {
  label?: string;
  /** Helper text under the control (hidden while an error shows). */
  hint?: string;
  error?: string | null;
  optional?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Label + control + hint / error — the frame every form control shares. */
export function Field({ label, hint, error, optional, children, style }: FieldProps) {
  const s = useStyles();
  return (
    <View style={[s.root, style]}>
      {label ? (
        <View style={s.labelRow}>
          <Text variant="label">{label}</Text>
          {optional ? <Text variant="caption">Optional</Text> : null}
        </View>
      ) : null}
      {children}
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite" accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption">{hint}</Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.xs + 2 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
}));
