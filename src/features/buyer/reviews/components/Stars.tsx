import { Pressable, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { makeStyles } from '@/theme';
import { Icon } from '@/ui';

import { filledStars, starLabel, starsLabel } from '../model';

const FIVE = [1, 2, 3, 4, 5] as const;

/** A rating shown as five stars (read as "4 out of 5 stars"). */
export function Stars({ rating, size = 15 }: { rating: number; size?: number }) {
  const s = useStyles();
  const filled = filledStars(rating);
  return (
    <View style={s.row} accessible accessibilityRole="image" accessibilityLabel={starsLabel(rating)}>
      {FIVE.map((n) => (
        <Icon key={n} name={n <= filled ? 'star' : 'star-outline'} size={size} color={n <= filled ? 'warning' : 'lineStrong'} />
      ))}
    </View>
  );
}

/** Five large stars to tap (44-pt targets); 0 = not rated yet. */
export function StarInput({ value, onChange }: { value: number; onChange: (rating: number) => void }) {
  const s = useStyles();
  return (
    <View style={s.input} accessibilityRole="radiogroup" accessibilityLabel="Rating">
      {FIVE.map((n) => (
        <Pressable
          key={n}
          accessibilityRole="radio"
          accessibilityLabel={starLabel(n)}
          accessibilityState={{ selected: value === n }}
          onPress={() => {
            haptic('selection');
            onChange(n);
          }}
          style={({ pressed }) => [s.star, pressed && s.pressed]}
        >
          <Icon name={n <= value ? 'star' : 'star-outline'} size={36} color={n <= value ? 'warning' : 'lineStrong'} />
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  input: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
}));
