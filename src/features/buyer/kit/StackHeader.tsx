import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { IconButton, Text } from '@/ui';

/** Back, or — when the screen was opened by a link and has nothing under it — to `fallback` (Home by default). */
export const useGoBack = (fallback: string = appRoutes.buyerHome): (() => void) => {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace(href(fallback)));
};

export interface StackHeaderProps {
  title?: string;
  subtitle?: string;
  /** Right-hand controls (icon buttons). */
  right?: ReactNode;
  /** Where Back goes when there is no history. */
  fallback?: string;
  onBack?: () => void;
}

/** Header of a pushed screen: back button, one-line title, optional actions. Pass it as `<Screen header={…}>`. */
export function StackHeader({ title, subtitle, right, fallback, onBack }: StackHeaderProps) {
  const s = useStyles();
  const goBack = useGoBack(fallback);
  return (
    <View style={s.root}>
      <IconButton icon="chevron-back" accessibilityLabel="Back" variant="surface" onPress={onBack ?? goBack} />
      <View style={s.texts}>
        {title ? (
          <Text variant="heading" numberOfLines={1}>
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text variant="caption" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={s.right}>{right}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.layout.screenPadding,
    paddingTop: t.spacing.sm,
    paddingBottom: t.spacing.sm,
  },
  texts: { flex: 1, gap: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
}));
