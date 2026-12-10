import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { haptic } from '@/lib/haptics';
import { makeStyles } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface Segment<V extends string = string> {
  value: V;
  label: string;
  icon?: IconName;
}

export interface SegmentedControlProps<V extends string = string> {
  segments: readonly Segment<V>[];
  value: V;
  onChange: (value: V) => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Two to four equal tabs in one pill (Buyer | Seller, Stone | Furniture). */
export function SegmentedControl<V extends string = string>({ segments, value, onChange, accessibilityLabel, style }: SegmentedControlProps<V>) {
  const s = useStyles();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={[s.track, style]}>
      {segments.map((segment) => {
        const active = segment.value === value;
        return (
          <Pressable
            key={segment.value}
            accessibilityRole="tab"
            accessibilityLabel={segment.label}
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (active) return;
              haptic('selection');
              onChange(segment.value);
            }}
            style={[s.segment, active && s.segmentActive]}
          >
            {segment.icon ? <Icon name={segment.icon} size={16} color={active ? 'brand' : 'muted'} /> : null}
            <Text variant="label" color={active ? 'brand' : 'muted'} numberOfLines={1}>
              {segment.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  track: { flexDirection: 'row', padding: 4, borderRadius: t.radii.pill, backgroundColor: t.colors.surfaceAlt, gap: 4 },
  segment: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: t.radii.pill,
    paddingHorizontal: t.spacing.md,
  },
  segmentActive: { backgroundColor: t.colors.surface, ...t.shadows.card },
}));
