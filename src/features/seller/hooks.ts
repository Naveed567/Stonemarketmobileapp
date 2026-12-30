import { useQueryClient } from '@tanstack/react-query';

import { useFlags } from '@/config/hooks';
import { privateKey, useMe, type SellerProfile, type SessionUser } from '@/session';

import { lineBlock, pendingLines, sellerLines, type LineBlock, type SellerLine, type SellerLineKey } from './lines';

export interface SellerAccount {
  user: SessionUser | null;
  profile: SellerProfile | null;
  verified: boolean;
  /** `/api/auth/me` has answered in this run (the stored snapshot has no line terms). */
  fresh: boolean;
  refetch: () => Promise<unknown>;
}

/** The signed-in seller (kept fresh from `/api/auth/me`). */
export const useSeller = (): SellerAccount => {
  const { user, refetch } = useMe('seller');
  const client = useQueryClient();
  const fresh = client.getQueryData(privateKey('seller', 'me')) !== undefined;
  const profile = user?.sellerProfile ?? null;
  return { user, profile, verified: profile?.verificationStatus === 'verified', fresh, refetch };
};

/** Lines this seller may open: approved AND the feature flag is on (furniture: every verified seller while its flag is on). */
export const useSellerLines = (): { lines: SellerLine[]; pending: string[]; has: (key: SellerLineKey) => boolean; blockOf: (key: SellerLineKey) => LineBlock | null } => {
  const { profile } = useSeller();
  const flags = useFlags();
  const lines = sellerLines(profile, flags);
  return {
    lines,
    pending: pendingLines(profile),
    has: (key) => lines.some((l) => l.key === key),
    blockOf: (key) => lineBlock(profile, flags, key),
  };
};

/** Call after anything that changes the seller profile (line terms, line requests, account edits). */
export const useRefreshSeller = (): (() => Promise<void>) => {
  const client = useQueryClient();
  return async () => {
    await client.invalidateQueries({ queryKey: privateKey('seller', 'me') });
  };
};
