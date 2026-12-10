import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { haptic } from '@/lib/haptics';
import { HIT_TARGET, useTheme, type ThemeColors } from '@/theme';

import { Icon, type IconName } from './Icon';

export interface IconButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  icon: IconName;
  /** Required: an icon alone says nothing to a screen reader. */
  accessibilityLabel: string;
  variant?: 'plain' | 'tinted' | 'surface' | 'overlay';
  size?: number;
  color?: keyof ThemeColors;
  style?: StyleProp<ViewStyle>;
}

/** A 44-pt round icon control. `overlay` sits on photos and video. */
export function IconButton({ icon, variant = 'plain', size = 22, color, onPress, disabled, style, ...rest }: IconButtonProps) {
  const t = useTheme();
  const background: Record<NonNullable<IconButtonProps['variant']>, string> = {
    plain: 'transparent',
    tinted: t.colors.brandTint,
    surface: t.colors.surface,
    overlay: 'rgba(10, 27, 19, 0.55)',
  };
  const tint: keyof ThemeColors = color ?? (variant === 'overlay' ? 'white' : variant === 'tinted' ? 'brand' : 'ink');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={(e) => {
        haptic('light');
        onPress?.(e);
      }}
      style={({ pressed }) => [
        {
          width: HIT_TARGET,
          height: HIT_TARGET,
          borderRadius: HIT_TARGET / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: background[variant],
          opacity: disabled ? 0.4 : pressed ? 0.65 : 1,
        },
        variant === 'surface' ? { borderWidth: 1, borderColor: t.colors.line } : null,
        style,
      ]}
      {...rest}
    >
      <Icon name={icon} size={size} color={tint} />
    </Pressable>
  );
}
