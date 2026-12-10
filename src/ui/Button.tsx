import { ActivityIndicator, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { haptic } from '@/lib/haptics';
import { makeStyles, useTheme, type ThemeColors } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  /** Stretch to the container width (default for md / lg). */
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

const HEIGHT: Record<ButtonSize, number> = { sm: 44, md: 50, lg: 54 };

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled,
  fullWidth = size !== 'sm',
  onPress,
  style,
  ...rest
}: ButtonProps) {
  const t = useTheme();
  const s = useStyles();
  const blocked = !!disabled || loading;

  const fg: keyof ThemeColors = variant === 'primary' || variant === 'danger' ? 'onBrand' : variant === 'secondary' ? 'ink' : 'brand';
  const bg = (pressed: boolean): string =>
    variant === 'primary'
      ? pressed ? t.colors.brandPressed : t.colors.brand
      : variant === 'danger'
        ? pressed ? '#8F1D17' : t.colors.danger
        : variant === 'secondary'
          ? pressed ? t.colors.surfaceAlt : t.colors.surface
          : pressed ? t.colors.brandTint : 'transparent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: blocked, busy: loading }}
      disabled={blocked}
      onPress={(e) => {
        haptic(variant === 'danger' ? 'medium' : 'light');
        onPress?.(e);
      }}
      style={({ pressed }) => [
        s.base,
        { height: HEIGHT[size], backgroundColor: bg(pressed), paddingHorizontal: size === 'sm' ? t.spacing.lg : t.spacing.xl },
        variant === 'secondary' && s.outlined,
        fullWidth ? s.fullWidth : s.inline,
        disabled && !loading ? s.disabled : null,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={t.colors[fg]} />
      ) : (
        <View style={s.content}>
          {icon ? <Icon name={icon} size={size === 'sm' ? 18 : 20} color={fg} /> : null}
          <Text variant={size === 'sm' ? 'label' : 'bodyStrong'} color={fg} numberOfLines={1} style={s.label}>
            {label}
          </Text>
          {iconRight ? <Icon name={iconRight} size={size === 'sm' ? 18 : 20} color={fg} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  base: { borderRadius: t.radii.pill, alignItems: 'center', justifyContent: 'center' },
  outlined: { borderWidth: 1, borderColor: t.colors.lineStrong },
  fullWidth: { alignSelf: 'stretch' },
  inline: { alignSelf: 'flex-start' },
  disabled: { opacity: 0.45 },
  content: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  label: { flexShrink: 1 },
}));
