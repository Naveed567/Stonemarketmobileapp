import { memo } from 'react';
import { Pressable } from 'react-native';

import { haptic } from '@/lib/haptics';
import { HIT_TARGET, makeStyles } from '@/theme';
import { Icon, Text } from '@/ui';

/** An active filter: tap to remove it. */
export const RemovableChip = memo(function RemovableChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Remove filter ${label}`}
      hitSlop={{ top: (HIT_TARGET - 38) / 2, bottom: (HIT_TARGET - 38) / 2 }}
      onPress={() => {
        haptic('selection');
        onRemove();
      }}
      style={({ pressed }) => [s.chip, pressed && s.pressed]}
    >
      <Text variant="label" color="brand" numberOfLines={1} style={s.label}>
        {label}
      </Text>
      <Icon name="close" size={15} color="brand" />
    </Pressable>
  );
});

const useStyles = makeStyles((t) => ({
  chip: {
    height: 38,
    maxWidth: 240,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: t.spacing.md + 2,
    paddingRight: t.spacing.md - 2,
    borderRadius: t.radii.pill,
    borderWidth: 1,
    borderColor: t.colors.brand,
    backgroundColor: t.colors.brandTint,
  },
  pressed: { opacity: 0.75 },
  label: { flexShrink: 1 },
}));
