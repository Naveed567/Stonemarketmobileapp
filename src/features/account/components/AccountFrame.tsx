import type { ReactElement, ReactNode } from 'react';
import { View, type RefreshControlProps } from 'react-native';

import { SignInPrompt } from '@/features/common/ComingSoon';
import { StackHeader } from '@/features/buyer/kit';
import { accountFor } from '@/navigation/route-map';
import { useIsSignedIn, useMode, type Role } from '@/session';
import { makeStyles } from '@/theme';
import { ErrorState, Screen, Skeleton, type IconName } from '@/ui';

import { useAccount } from '../api';
import type { Account } from '../types';

/** The role an account screen acts on: the one it was mounted with, else the active mode's. */
export const useAccountRole = (role?: Role): Role => {
  const mode = useMode();
  return role ?? mode;
};

export interface AccountFrameProps {
  role: Role;
  title: string;
  /** Guests see this instead of the screen (never a redirect). */
  guest: { icon: IconName; title: string; message: string };
  refreshControl?: ReactElement<RefreshControlProps>;
  children: ReactNode;
}

/** Page frame of every account screen: header with Back to the Account tab, and the sign-in prompt for guests. */
export function AccountFrame({ role, title, guest, refreshControl, children }: AccountFrameProps) {
  const s = useStyles();
  const signedIn = useIsSignedIn(role);
  return (
    <Screen mode="form" header={<StackHeader title={title} fallback={accountFor(role)} />} refreshControl={signedIn ? refreshControl : undefined} contentStyle={s.content}>
      {signedIn ? children : <SignInPrompt role={role} icon={guest.icon} title={guest.title} message={guest.message} />}
    </Screen>
  );
}

/** Skeleton of a short form while `GET /api/account` is on its way. */
export function AccountSkeleton({ rows = 3 }: { rows?: number }) {
  const s = useStyles();
  return (
    <View style={s.skeleton} accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={s.skeletonRow}>
          <Skeleton width={120} height={14} />
          <Skeleton height={52} radius={14} />
        </View>
      ))}
      <Skeleton height={52} radius={26} />
    </View>
  );
}

export interface WithAccountProps {
  role: Role;
  skeletonRows?: number;
  children: (account: Account) => ReactNode;
}

/** Loads the account (skeleton → error + retry → content). Render it inside `AccountFrame`, for signed-in users only. */
export function WithAccount({ role, skeletonRows, children }: WithAccountProps) {
  const signedIn = useIsSignedIn(role);
  const query = useAccount(role, signedIn);
  if (!signedIn) return null;
  if (query.data) return <>{children(query.data)}</>;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />;
  return <AccountSkeleton rows={skeletonRows} />;
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.lg, paddingTop: t.spacing.sm, paddingBottom: t.spacing.huge },
  skeleton: { gap: t.spacing.xl },
  skeletonRow: { gap: t.spacing.sm },
}));
