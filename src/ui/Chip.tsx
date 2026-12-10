import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { haptic } from '@/lib/haptics';
import { HIT_TARGET, makeStyles } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  icon?: IconName;
  /** Small number after the label (live count). */
  count?: number;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Filter / category pill. The visual pill is 38 pt; the touch target is padded to 44. */
export function Chip({ label, selected = false, icon, count, onPress, disabled, style }: ChipProps) {
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count !== undefined ? `${label}, ${count}` : label}
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled || !onPress}
      hitSlop={{ top: (HIT_TARGET - 38) / 2, bottom: (HIT_TARGET - 38) / 2 }}
      onPress={() => {
        haptic('selection');
        onPress?.();
      }}
      style={({ pressed }) => [s.chip, selected && s.selected, pressed && s.pressed, disabled && s.disabled, style]}
    >
      {icon ? <Icon name={icon} size={16} color={selected ? 'onBrand' : 'muted'} /> : null}
      <Text variant="label" color={selected ? 'onBrand' : 'ink'} numberOfLines={1}>
        {label}
      </Text>
      {count !== undefined ? (
        <Text variant="caption" color={selected ? 'onBrand' : 'subtle'}>
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  chip: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: t.spacing.lg - 2,
    borderRadius: t.radii.pill,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  selected: { backgroundColor: t.colors.brand, borderColor: t.colors.brand },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
}));
