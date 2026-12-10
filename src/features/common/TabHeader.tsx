import type { ReactNode } from 'react';
import { View } from 'react-native';

import { makeStyles } from '@/theme';
import { Text } from '@/ui';

export interface TabHeaderProps {
  title: string;
  subtitle?: string;
  /** Right-hand control (icon button, badge). */
  right?: ReactNode;
}

/** Large title at the top of a tab. */
export function TabHeader({ title, subtitle, right }: TabHeaderProps) {
  const s = useStyles();
  return (
    <View style={s.root}>
      <View style={s.texts}>
        <Text variant="display">{title}</Text>
        {subtitle ? <Text color="muted">{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.layout.screenPadding,
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.md,
  },
  texts: { flex: 1, gap: 2 },
}));
