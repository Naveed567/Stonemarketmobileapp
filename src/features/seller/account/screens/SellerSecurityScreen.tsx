import { useRouter } from 'expo-router';

import { useAccount } from '@/features/account/api';
import { formatPhoneForDisplay } from '@/lib/phone';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useMe } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Banner, Card, Divider, ListItem, Screen, Text, usePullToRefresh } from '@/ui';

import { StackHeader } from '../../kit';
import { sellerRoutes } from '../../routes';
import { emailRow, passwordRow } from '../model';

/**
 * Login & security (`/dashboard/account/security`) — the web account page's
 * second card as a hub: each row opens the app's own account screen
 * (password / phone / email change with a one-time code, account deletion).
 * Those screens act on the active mode's session, which is the seller's here.
 */
export function SellerSecurityScreen() {
  const s = useStyles();
  const router = useRouter();
  const { user } = useMe('seller');
  const account = useAccount('seller');
  const refresh = usePullToRefresh(account.refetch);
  const go = (path: string) => router.push(href(path));

  // The account answer knows whether a password exists; until it arrives the row keeps the common wording.
  const facts = account.data?.user;
  const phone = formatPhoneForDisplay(facts?.phoneE164 ?? facts?.phone ?? user?.phone);
  const email = emailRow(facts ? facts.email : user?.email);
  const password = passwordRow(facts?.hasPassword ?? true);

  return (
    <Screen
      header={<StackHeader title="Security" subtitle="Login details and your account" fallback={sellerRoutes.account} />}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      contentStyle={s.content}
    >
      <Text color="muted">Changes to your phone or email are confirmed with a one-time code. After a change you stay signed in on this phone only.</Text>
      {account.isError && !account.data ? <Banner tone="warning" message="Could not load your login details just now. The screens below still work." actionLabel="Try again" onAction={() => void account.refetch()} /> : null}

      <Text variant="overline" style={s.title}>
        Login
      </Text>
      <Card padded={false}>
        <ListItem icon="call-outline" title="Phone (login)" subtitle="Change it with a code sent to the new number" value={phone || 'Not added'} onPress={() => go(appRoutes.accountPhone)} />
        <Divider inset={64} />
        <ListItem icon="mail-outline" title={email.title} subtitle="Confirmed with a code sent to the new address" value={email.value} onPress={() => go(appRoutes.accountEmail)} />
        <Divider inset={64} />
        <ListItem icon="lock-closed-outline" title={password.title} subtitle={password.subtitle} onPress={() => go(appRoutes.accountPassword)} />
      </Card>

      <Text variant="overline" style={s.title}>
        Account
      </Text>
      <Card padded={false}>
        <ListItem icon="trash-outline" title="Delete my account" subtitle="Ask StoneMarket to delete your account and its data" tone="danger" onPress={() => go(appRoutes.accountDelete)} />
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.md, paddingTop: t.spacing.sm, paddingBottom: t.spacing.huge },
  title: { marginTop: t.spacing.md, marginLeft: t.spacing.xs },
}));
