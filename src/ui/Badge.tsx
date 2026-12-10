import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type ThemeColors } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type BadgeTone = 'brand' | 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const TONES: Record<BadgeTone, { bg: keyof ThemeColors; fg: keyof ThemeColors }> = {
  brand: { bg: 'brandTint', fg: 'brand' },
  neutral: { bg: 'surfaceAlt', fg: 'muted' },
  success: { bg: 'successTint', fg: 'success' },
  warning: { bg: 'warningTint', fg: 'warning' },
  danger: { bg: 'dangerTint', fg: 'danger' },
  info: { bg: 'infoTint', fg: 'info' },
};

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}

/** Small status pill: "Verified", "Pending review", "New". */
export function Badge({ label, tone = 'brand', icon, style }: BadgeProps) {
  const t = useTheme();
  const { bg, fg } = TONES[tone];
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: 4,
          paddingHorizontal: t.spacing.sm + 2,
          paddingVertical: 4,
          borderRadius: t.radii.pill,
          backgroundColor: t.colors[bg],
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={13} color={fg} /> : null}
      <Text variant="caption" color={fg} style={{ fontFamily: t.fonts.semibold }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
