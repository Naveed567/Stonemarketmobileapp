import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { useMobileConfig } from '@/config/hooks';
import { useIsSignedIn, type Role } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Banner, Button, Card, ErrorState, Icon, Input, PasswordInput, Text, showToast, usePullToRefresh } from '@/ui';

import { cancelDeletion, requestDeletion, useAccount, useDeletionRequest } from '../api';
import { AccountFrame, AccountSkeleton, useAccountRole } from '../components/AccountFrame';
import { DELETE_REASON_MAX, daysLeftText, deleteReasonProblem, deletionBody, deletionView, type DeletionView } from '../logic/deletion';
import { accountErrorOf } from '../logic/errors';
import type { Account } from '../types';

/**
 * Delete my account (`/account/delete`). A REQUEST: the StoneMarket team
 * deletes the account by hand within the stated days; until then the account
 * keeps working and the request can be cancelled.
 */
export function DeleteAccountScreen({ role: roleProp }: { role?: Role }) {
  const role = useAccountRole(roleProp);
  const signedIn = useIsSignedIn(role);
  const { config } = useMobileConfig();
  const account = useAccount(role, signedIn);
  const deletion = useDeletionRequest(role, signedIn);
  const refresh = usePullToRefresh(() => Promise.all([account.refetch(), deletion.refetch()]));
  const [now] = useState(() => Date.now());

  const failed = !account.data ? account : !deletion.data ? deletion : null;

  return (
    <AccountFrame
      role={role}
      title="Delete my account"
      guest={{ icon: 'trash-outline', title: 'Sign in to delete your account', message: 'Only the owner of an account can ask for it to be deleted.' }}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
    >
      {!signedIn ? null : account.data && deletion.data ? (
        <DeletionBody role={role} account={account.data} view={deletionView(deletion.data, now, config.accountDeletionDays)} />
      ) : failed?.isError ? (
        <ErrorState error={failed.error} onRetry={() => void failed.refetch()} retrying={failed.isFetching} />
      ) : (
        <AccountSkeleton rows={2} />
      )}
    </AccountFrame>
  );
}

function DeletionBody({ role, account, view }: { role: Role; account: Account; view: DeletionView }) {
  const s = useStyles();
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  /** The server's own confirmation line, shown after the request was filed. */
  const [filed, setFiled] = useState<string | null>(null);

  const hasPassword = account.user.hasPassword;
  const reasonError = deleteReasonProblem(reason);
  const passwordError = hasPassword && !password ? 'Enter your password to confirm' : null;

  const request = useMutation({
    mutationFn: () => requestDeletion(role, deletionBody({ reason, password, hasPassword })),
    onSuccess: (res) => {
      setFiled(res.message);
      setPassword('');
      setReason('');
      setSubmitted(false);
      showToast({ kind: 'info', message: 'Your deletion request was sent.' });
    },
  });
  const cancel = useMutation({
    mutationFn: () => cancelDeletion(role),
    onSuccess: () => {
      setFiled(null);
      request.reset();
      showToast({ kind: 'success', message: 'Request cancelled. Your account stays.' });
    },
    onError: (e) => showToast({ kind: 'error', message: accountErrorOf('delete', e).message }),
  });
  const failure = request.error ? accountErrorOf('delete', request.error) : null;

  if (view.kind === 'pending') {
    return (
      <>
        {filed ? <Banner tone="info" title="Request received" message={filed} /> : null}
        <Card style={s.card}>
          <View style={s.head}>
            <Icon name="time-outline" size={22} color="warning" />
            <Text variant="heading" style={s.flex}>
              Deletion requested
            </Text>
          </View>
          <Fact label="Requested on" value={view.requestedOn} />
          <Fact label="Will be deleted by" value={view.deleteBy ? `${view.deleteBy} (${daysLeftText(view.daysLeft)})` : daysLeftText(view.daysLeft)} />
          {view.reason ? <Fact label="Your reason" value={view.reason} /> : null}
          <Text color="muted">
            {view.overdue
              ? 'The StoneMarket team is handling your request. Your account works until it is deleted.'
              : 'Your account keeps working until then. The StoneMarket team deletes it by hand — changed your mind? Cancel the request below.'}
          </Text>
        </Card>
        <Button
          label="Cancel request — keep my account"
          variant="secondary"
          loading={cancel.isPending}
          onPress={() =>
            Alert.alert('Keep your account?', 'Your deletion request will be cancelled and nothing is deleted.', [
              { text: 'Not now', style: 'cancel' },
              { text: 'Cancel the request', onPress: () => cancel.mutate() },
            ])
          }
          fullWidth
        />
      </>
    );
  }

  const submit = () => {
    setSubmitted(true);
    if (reasonError || passwordError) return;
    Alert.alert('Delete your account?', `Your request goes to the StoneMarket team, who delete the account within ${view.days} days. You can cancel until then.`, [
      { text: 'Keep my account', style: 'cancel' },
      { text: 'Request deletion', style: 'destructive', onPress: () => request.mutate() },
    ]);
  };

  return (
    <>
      <Card style={s.card}>
        <View style={s.head}>
          <Icon name="warning-outline" size={22} color="danger" />
          <Text variant="heading" style={s.flex}>
            What happens
          </Text>
        </View>
        <Point text={`You send a request. The StoneMarket team deletes your account within ${view.days} days.`} />
        <Point text="Until then your account keeps working, and you can cancel the request at any time." />
        <Point text="Once deleted, your profile, saved items and sign-in are removed and cannot be brought back." />
        <Point text="Records StoneMarket must keep by law, such as completed orders and payments, are kept without your sign-in." />
      </Card>
      {failure && failure.field !== 'currentPassword' ? <Banner tone="danger" message={failure.message} /> : null}
      <Input
        label="Why are you leaving?"
        optional
        multiline
        value={reason}
        onChangeText={setReason}
        maxLength={DELETE_REASON_MAX}
        hint={`${reason.trim().length} / ${DELETE_REASON_MAX}`}
        error={submitted ? reasonError : null}
        editable={!request.isPending}
      />
      {hasPassword ? (
        <PasswordInput
          label="Your password"
          value={password}
          onChangeText={setPassword}
          hint="To make sure it is really you."
          error={failure?.field === 'currentPassword' ? failure.message : submitted ? passwordError : null}
          editable={!request.isPending}
        />
      ) : null}
      <Button label="Request account deletion" variant="danger" icon="trash-outline" onPress={submit} loading={request.isPending} fullWidth />
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const s = useStyles();
  return (
    <View style={s.fact}>
      <Text variant="label" color="muted">
        {label}
      </Text>
      <Text variant="bodyStrong">{value || '—'}</Text>
    </View>
  );
}

function Point({ text }: { text: string }) {
  const s = useStyles();
  return (
    <View style={s.point}>
      <Icon name="ellipse" size={7} color="muted" style={s.dot} />
      <Text style={s.flex}>{text}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: t.spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  flex: { flex: 1 },
  fact: { gap: 2 },
  point: { flexDirection: 'row', gap: t.spacing.sm, alignItems: 'flex-start' },
  dot: { marginTop: 8 },
}));
