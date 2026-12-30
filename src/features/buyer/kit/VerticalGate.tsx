import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useMobileConfig } from '@/config/hooks';
import type { VerticalKey } from '@/config/mobile-config';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { EmptyState, Screen, Skeleton } from '@/ui';

import { StackHeader } from './StackHeader';

const NAMES: Record<VerticalKey, string> = {
  machinery: 'Machinery',
  blocks: 'Blocks',
  furniture: 'Furniture & decor',
  services: 'Services',
  supplies: 'Supplies',
};

/** The friendly screen a deep link lands on while a section is switched off. */
export function NotAvailable({ title, message }: { title?: string; message?: string }) {
  const router = useRouter();
  return (
    <Screen header={<StackHeader />}>
      <EmptyState
        icon="time-outline"
        title={title ?? 'Not available yet'}
        message={message ?? 'This part of StoneMarket is not open in the app yet. Stone listings are — have a look.'}
        actionLabel="Browse stone"
        onAction={() => router.replace(href(appRoutes.buyerHome))}
      />
    </Screen>
  );
}

/**
 * Wraps every screen of a section (machinery, blocks, furniture, services,
 * supplies). The section's routes stay reachable by link, but while its flag
 * (`/api/mobile/config`) is off the visitor sees "not available" instead of
 * calling an API that would answer 404. Menus and doors use
 * `useVisibleVerticals()` (flag AND ≥ 1 live item) — this gate is the flag only.
 */
export function VerticalGate({ vertical, children }: { vertical: VerticalKey; children: ReactNode }) {
  const s = useStyles();
  const { config, isLoaded } = useMobileConfig();
  if (config.flags[vertical]) return <>{children}</>;
  if (!isLoaded)
    return (
      <Screen header={<StackHeader />}>
        <View style={s.loading}>
          <Skeleton height={28} width="60%" />
          <Skeleton height={160} radius={16} />
          <Skeleton height={160} radius={16} />
        </View>
      </Screen>
    );
  return <NotAvailable title={`${NAMES[vertical]} is not available yet`} />;
}

const useStyles = makeStyles((t) => ({
  loading: { gap: t.spacing.lg, paddingTop: t.spacing.lg },
}));
