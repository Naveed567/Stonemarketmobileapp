import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '@/theme';

export interface CardProps {
  children: ReactNode;
  /** Inner padding (default on). Media cards turn it off. */
  padded?: boolean;
  /** Soft shadow instead of a flat bordered card. */
  elevated?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** White surface with the brand's large radius and warm border. */
export function Card({ children, padded = true, elevated = false, onPress, accessibilityLabel, style }: CardProps) {
  const s = useStyles();
  const base = [s.card, padded && s.padded, elevated && s.elevated, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [...base, pressed && s.pressed]}
    >
      {children}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radii.card,
    borderWidth: 1,
    borderColor: t.colors.line,
    overflow: 'hidden',
  },
  padded: { padding: t.spacing.lg },
  elevated: { ...t.shadows.card, overflow: 'visible' },
  pressed: { opacity: 0.85 },
}));
