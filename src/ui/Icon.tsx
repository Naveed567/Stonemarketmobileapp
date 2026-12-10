import Ionicons from '@expo/vector-icons/Ionicons';
import type { StyleProp, TextStyle } from 'react-native';

import { useTheme, type ThemeColors } from '@/theme';

/** One icon family across the app: Ionicons (outline for idle, filled for active states). */
export type IconName = keyof typeof Ionicons.glyphMap;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: keyof ThemeColors;
  style?: StyleProp<TextStyle>;
}

/** Decorative by default (hidden from screen readers) — the control around it carries the label. */
export function Icon({ name, size = 22, color = 'ink', style }: IconProps) {
  const t = useTheme();
  return (
    <Ionicons
      name={name}
      size={size}
      color={t.colors[color]}
      style={style}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
