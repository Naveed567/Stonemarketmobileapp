import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { IconButton, Text } from '@/ui';

import { sellerRoutes } from '../routes';

export interface StackHeaderProps {
  title: string;
  subtitle?: string | null;
  /** Right-hand controls (icon buttons). */
  right?: ReactNode;
  /** Override Back (forms ask about unsaved changes through `useUnsavedGuard`, not here). */
  onBack?: () => void;
  /** Where Back goes when the screen was opened by a link and has nothing under it. */
  fallback?: string;
}

/** Header of a pushed seller screen: Back, a title that may wrap to two lines, actions. */
export function StackHeader({ title, subtitle, right, onBack, fallback = sellerRoutes.home }: StackHeaderProps) {
  const s = useStyles();
  const router = useRouter();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace(href(fallback))));
  return (
    <View style={s.root}>
      <IconButton icon="chevron-back" accessibilityLabel="Back" onPress={back} />
      <View style={s.texts}>
        <Text variant="heading" numberOfLines={2}>
          {title}
        </Text>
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
  root: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs, paddingHorizontal: t.spacing.sm, paddingVertical: t.spacing.sm, minHeight: 56 },
  texts: { flex: 1, gap: 1 },
  right: { flexDirection: 'row', alignItems: 'center' },
}));
