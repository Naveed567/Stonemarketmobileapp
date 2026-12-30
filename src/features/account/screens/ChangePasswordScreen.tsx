import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { otpProblem } from '@/features/auth/validation';
import { useGoBack } from '@/features/buyer/kit';
import { formatPhoneForDisplay } from '@/lib/phone';
import { accountFor } from '@/navigation/route-map';
import type { Role } from '@/session';
import { Banner, Button, PasswordInput, Text, showToast, useCountdown } from '@/ui';

import { changePassword, requestPasswordCode } from '../api';
import { AccountFrame, WithAccount, useAccountRole } from '../components/AccountFrame';
import { OtpStep } from '../components/OtpStep';
import { accountErrorOf } from '../logic/errors';
import { PASSWORD_HINT, changedPasswordProblem } from '../logic/password';
import type { Account, OtpSent } from '../types';

const DONE = 'Password changed. Other devices were signed out.';

/**
 * Change password (`/account/password`). With a password: current + new.
 * Without one (a guest-inquiry or social account): a code to the account
 * phone stands in for the current password.
 */
export function ChangePasswordScreen({ role: roleProp }: { role?: Role }) {
  const role = useAccountRole(roleProp);
  return (
    <AccountFrame role={role} title="Password" guest={{ icon: 'lock-closed-outline', title: 'Sign in to change your password', message: 'Forgot it? Use "Forgot password" on the sign-in screen.' }}>
      <WithAccount role={role} skeletonRows={2}>
        {(account) => (account.user.hasPassword ? <WithCurrentPassword role={role} /> : <WithCode role={role} account={account} />)}
      </WithAccount>
    </AccountFrame>
  );
}

function WithCurrentPassword({ role }: { role: Role }) {
  const goBack = useGoBack(accountFor(role));
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const currentError = current ? null : 'Enter your current password';
  const nextError = changedPasswordProblem(next, current);

  const save = useMutation({
    mutationFn: () => changePassword(role, { currentPassword: current, newPassword: next }),
    onSuccess: () => {
      showToast({ kind: 'success', message: DONE });
      goBack();
    },
  });
  const failure = save.error ? accountErrorOf('password', save.error) : null;

  const submit = () => {
    setSubmitted(true);
    if (currentError || nextError) return;
    save.mutate();
  };

  return (
    <>
      <Text color="muted">Changing your password signs you out on every other phone and browser. This phone stays signed in.</Text>
      {failure && !failure.field ? <Banner tone="danger" message={failure.message} /> : null}
      <PasswordInput
        label="Current password"
        value={current}
        onChangeText={setCurrent}
        error={failure?.field === 'currentPassword' ? failure.message : submitted ? currentError : null}
        editable={!save.isPending}
        returnKeyType="next"
      />
      <PasswordInput
        mode="new"
        label="New password"
        value={next}
        onChangeText={setNext}
        hint={PASSWORD_HINT}
        error={failure?.field === 'newPassword' ? failure.message : submitted ? nextError : null}
        editable={!save.isPending}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label="Change password" onPress={submit} loading={save.isPending} fullWidth />
    </>
  );
}

function WithCode({ role, account }: { role: Role; account: Account }) {
  const goBack = useGoBack(accountFor(role));
  const [sent, setSent] = useState<OtpSent | null>(null);
  const [code, setCode] = useState('');
  const [next, setNext] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const cooldown = useCountdown();

  const codeError = otpProblem(code);
  const nextError = changedPasswordProblem(next);

  const send = useMutation({
    mutationFn: () => requestPasswordCode(role),
    onSuccess: (res) => {
      setSent(res);
      setCode('');
      cooldown.restart(res.cooldownSec ?? 60);
    },
    onError: (e) => {
      const wait = accountErrorOf('password', e).retryAfterSec;
      if (wait) cooldown.restart(wait);
    },
  });
  const save = useMutation({
    mutationFn: () => changePassword(role, { code, newPassword: next }),
    onSuccess: () => {
      showToast({ kind: 'success', message: 'Password set. Other devices were signed out.' });
      goBack();
    },
  });
  const sendFailure = send.error ? accountErrorOf('password', send.error) : null;
  const failure = save.error ? accountErrorOf('password', save.error) : null;

  const submit = () => {
    setSubmitted(true);
    if (codeError || nextError) return;
    save.mutate();
  };

  if (!sent) {
    const phone = formatPhoneForDisplay(account.user.phone);
    return (
      <>
        <Text color="muted">
          Your account has no password yet. {phone ? `We will text a 6-digit code to ${phone} so you can set one.` : 'We will text a 6-digit code to the phone number of your account so you can set one.'}
        </Text>
        {sendFailure ? <Banner tone="danger" message={sendFailure.message} /> : null}
        <Button label="Send code" icon="chatbubble-ellipses-outline" onPress={() => send.mutate()} loading={send.isPending} disabled={cooldown.secondsLeft > 0} fullWidth />
      </>
    );
  }

  return (
    <>
      <Text color="muted">{sent.sentTo ? `We sent a 6-digit code to ${sent.sentTo}.` : 'We sent a 6-digit code to your phone.'} It works for 10 minutes.</Text>
      {sendFailure ? <Banner tone="danger" message={sendFailure.message} /> : null}
      {failure && (!failure.field || failure.field === 'currentPassword') ? <Banner tone="danger" message={failure.message} /> : null}
      <OtpStep
        code={code}
        onChangeCode={(value) => {
          setCode(value);
          if (save.error) save.reset();
        }}
        error={failure?.field === 'code' ? failure.message : submitted ? codeError : null}
        sent={sent}
        secondsLeft={cooldown.secondsLeft}
        onResend={() => send.mutate()}
        resending={send.isPending}
        disabled={save.isPending}
      />
      <PasswordInput
        mode="new"
        label="New password"
        value={next}
        onChangeText={setNext}
        hint={PASSWORD_HINT}
        error={failure?.field === 'newPassword' ? failure.message : submitted ? nextError : null}
        editable={!save.isPending}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label="Set password" onPress={submit} loading={save.isPending} fullWidth />
    </>
  );
}
