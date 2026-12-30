import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '@/theme';
import { Text } from '@/ui';

export interface SectionProps {
  title?: string;
  /** One line under the title. */
  hint?: string;
  /** Right of the title (a count, a link). */
  right?: ReactNode;
  children: ReactNode;
  /** White card around the children (default) or bare. */
  card?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A titled group of form fields or rows. */
export function Section({ title, hint, right, children, card = true, style }: SectionProps) {
  const s = useStyles();
  return (
    <View style={[s.root, style]}>
      {title ? (
        <View style={s.head}>
          <View style={s.headTexts}>
            <Text variant="subheading">{title}</Text>
            {hint ? <Text variant="caption">{hint}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      <View style={card ? s.card : s.bare}>{children}</View>
    </View>
  );
}

/** Label + value line for detail screens. */
export function KeyValue({ label, value, strong }: { label: string; value: string | null | undefined; strong?: boolean }) {
  const s = useStyles();
  if (value === null || value === undefined || value === '') return null;
  return (
    <View style={s.kv}>
      <Text variant="caption" style={s.kvLabel}>
        {label}
      </Text>
      <Text variant={strong ? 'bodyStrong' : 'body'} style={s.kvValue}>
        {value}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.sm },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing.md, paddingHorizontal: t.spacing.xs },
  headTexts: { flex: 1, gap: 2 },
  card: { gap: t.spacing.lg, padding: t.spacing.lg, borderRadius: t.radii.card, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface },
  bare: { gap: t.spacing.md },
  kv: { flexDirection: 'row', gap: t.spacing.md, alignItems: 'flex-start' },
  kvLabel: { width: 120, paddingTop: 3 },
  kvValue: { flex: 1 },
}));
