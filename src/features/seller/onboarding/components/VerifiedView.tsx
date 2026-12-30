import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { href, resetTo } from '@/navigation/links';
import { sessionState } from '@/session';
import { makeStyles } from '@/theme';
import { Button, Icon, ListItem, Text, showToast } from '@/ui';
import { VERTICAL_LABELS, normalizeVerticals } from '@shared/seller-schema';

import { useSeller, useSellerLines } from '../../hooks';
import { sellerRoutes } from '../../routes';
import { LINE_KEY, firstListingPath } from '../model';
import type { OnboardingData } from '../types';

/**
 * Approved: a short welcome, "create your first …" per approved line the app
 * shows, and the way to the dashboard. The dashboard guard reads the profile
 * from `/api/auth/me`, so that is refreshed before leaving.
 */
export function VerifiedView({ data }: { data: OnboardingData }) {
  const s = useStyles();
  const router = useRouter();
  const { verified, refetch } = useSeller();
  const { has } = useSellerLines();
  const [leaving, setLeaving] = useState(false);

  // `me` may still say "pending" right after the team verified the account.
  useEffect(() => {
    if (!verified) void refetch();
  }, [verified, refetch]);

  const approved = normalizeVerticals(data.profile?.verticals ?? [], true);
  const cards = data.state.firstListings
    .filter((c) => !c.done && has(LINE_KEY[c.line]))
    .map((c) => ({ ...c, path: firstListingPath(c.href) }))
    .filter((c): c is typeof c & { path: string } => !!c.path);

  /** Runs `then` once the app's own copy of the account says "verified". */
  const leave = async (then: () => void) => {
    if (leaving) return;
    if (!verified) {
      setLeaving(true);
      await refetch().catch(() => undefined);
      setLeaving(false);
      // `useMe` writes the fresh user into the session store.
      if (sessionState().sessions.seller?.user.sellerProfile?.verificationStatus !== 'verified') {
        return showToast({ kind: 'error', message: 'Could not refresh your account. Check your connection and try again.' });
      }
    }
    then();
  };

  return (
    <View style={s.root}>
      <View style={s.hero}>
        <View style={s.heroIcon}>
          <Icon name="checkmark-circle" size={40} color="success" />
        </View>
        <Text variant="display" align="center" accessibilityRole="header">
          You’re verified — welcome to StoneMarket
        </Text>
        <Text color="muted" align="center">
          {approved.length ? `Approved: ${approved.map((l) => VERTICAL_LABELS[l] ?? l).join(' · ')}. ` : ''}
          {cards.length ? 'Add your first listing — buyers reach you only through StoneMarket.' : 'Buyers reach you only through StoneMarket.'}
        </Text>
      </View>
      {cards.length ? (
        <View style={s.cards}>
          {cards.map((c) => (
            <ListItem key={c.line} icon="add-circle-outline" title={c.label} subtitle={c.title} onPress={() => void leave(() => router.push(href(c.path)))} />
          ))}
        </View>
      ) : null}
      <Button
        label="Go to my dashboard"
        icon="grid-outline"
        variant={cards.length ? 'secondary' : 'primary'}
        loading={leaving}
        onPress={() => void leave(() => resetTo(router, sellerRoutes.home))}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.xl, paddingTop: t.spacing.xl },
  hero: { alignItems: 'center', gap: t.spacing.sm },
  heroIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.successTint, marginBottom: t.spacing.xs },
  cards: { borderRadius: t.radii.card, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface, overflow: 'hidden' },
}));
