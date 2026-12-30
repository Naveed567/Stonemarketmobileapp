import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { otpProblem } from '@/features/auth/validation';
import { useGoBack } from '@/features/buyer/kit';
import { formatPhoneForDisplay, type PhoneKind } from '@/lib/phone';
import { href } from '@/navigation/links';
import { accountFor, appRoutes } from '@/navigation/route-map';
import type { Role } from '@/session';
import { Banner, Button, Input, ListItem, PasswordInput, PhoneInput, Text, showToast, useCountdown } from '@/ui';

import { confirmContactChange, startContactChange, type ContactKind } from '../api';
import { AccountFrame, WithAccount, useAccountRole } from '../components/AccountFrame';
import { OtpStep } from '../components/OtpStep';
import { contactApiValue, contactProblem, type ContactInput } from '../logic/contact';
import { accountErrorOf } from '../logic/errors';
import type { Account, OtpSent } from '../types';

const COPY = {
  phone: {
    title: 'Phone number',
    guest: { icon: 'call-outline', title: 'Sign in to change your phone number', message: 'Your phone number is how you sign in to StoneMarket.' },
    current: 'Current number',
    intro: 'Your phone number is how you sign in. We text a code to the NEW number to make sure it is yours.',
    sentTo: (to: string) => `We texted a 6-digit code to ${to}.`,
    sentFallback: 'We texted a 6-digit code to your new number.',
    other: 'Use a different number',
    done: 'Phone number changed. Sign in with the new number from now on.',
  },
  email: {
    title: 'Email',
    guest: { icon: 'mail-outline', title: 'Sign in to change your email', message: 'We use your email for order updates and account notices.' },
    current: 'Current email',
    intro: 'We email a code to the NEW address to make sure it is yours.',
    sentTo: (to: string) => `We emailed a 6-digit code to ${to}.`,
    sentFallback: 'We emailed a 6-digit code to your new address.',
    other: 'Use a different email',
    done: 'Email changed.',
  },
} as const;

/**
 * Change phone (`/account/phone`) or email (`/account/email`): new value +
 * current password → a code to the NEW value → confirmed. The confirm answer
 * carries a new session token (every other device is signed out).
 */
export function ChangeContactScreen({ kind, role: roleProp }: { kind: ContactKind; role?: Role }) {
  const role = useAccountRole(roleProp);
  const copy = COPY[kind];
  return (
    <AccountFrame role={role} title={copy.title} guest={copy.guest}>
      <WithAccount role={role} skeletonRows={2}>
        {(account) => <ContactFlow kind={kind} role={role} account={account} />}
      </WithAccount>
    </AccountFrame>
  );
}

export function ChangePhoneScreen({ role }: { role?: Role }) {
  return <ChangeContactScreen kind="phone" role={role} />;
}

export function ChangeEmailScreen({ role }: { role?: Role }) {
  return <ChangeContactScreen kind="email" role={role} />;
}

function ContactFlow({ kind, role, account }: { kind: ContactKind; role: Role; account: Account }) {
  const router = useRouter();
  const goBack = useGoBack(accountFor(role));
  const copy = COPY[kind];

  const [value, setValue] = useState('');
  const [phoneKind, setPhoneKind] = useState<PhoneKind>('pk');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [submitted, setSubmitted] = useState(false);
  /** Set once a code went out: the value it is bound to + what the API said. */
  const [pending, setPending] = useState<{ value: string; sent: OtpSent } | null>(null);
  const cooldown = useCountdown();

  const input: ContactInput = kind === 'email' ? { kind, value } : { kind, value, phoneKind };
  const valueError = contactProblem(input);
  const passwordError = password ? null : 'Enter your current password';
  const codeError = otpProblem(code);

  const start = useMutation({
    mutationFn: (target: string) => startContactChange(role, kind, target, password),
    onSuccess: (sent, target) => {
      setPending({ value: target, sent });
      setCode('');
      setSubmitted(false);
      cooldown.restart(sent.cooldownSec ?? 60);
    },
    onError: (e) => {
      const wait = accountErrorOf(kind, e).retryAfterSec;
      if (wait) cooldown.restart(wait);
    },
  });
  const confirm = useMutation({
    mutationFn: (target: string) => confirmContactChange(role, kind, target, code),
    onSuccess: () => {
      showToast({ kind: 'success', message: copy.done });
      goBack();
    },
  });
  const startFailure = start.error ? accountErrorOf(kind, start.error) : null;
  const confirmFailure = confirm.error ? accountErrorOf(kind, confirm.error) : null;

  const setPasswordFirst = (
    <>
      <Banner tone="warning" title="Set a password first" message="Your account has no password yet. For your safety, changing this needs one." />
      <Button label="Set a password" icon="lock-closed-outline" onPress={() => router.push(href(appRoutes.accountPassword))} fullWidth />
    </>
  );

  if (!account.user.hasPassword) return setPasswordFirst;

  const currentValue = kind === 'phone' ? formatPhoneForDisplay(account.user.phone) : (account.user.email ?? '');

  if (!pending) {
    const submit = () => {
      setSubmitted(true);
      const target = contactApiValue(input);
      if (valueError || passwordError || !target) return;
      start.mutate(target);
    };
    if (startFailure?.action === 'set-password') return setPasswordFirst;
    return (
      <>
        <Text color="muted">{copy.intro}</Text>
        <ListItem icon={kind === 'phone' ? 'call-outline' : 'mail-outline'} title={copy.current} subtitle={currentValue || 'Not added yet'} />
        {startFailure && !startFailure.field ? <Banner tone="danger" message={startFailure.message} /> : null}
        {kind === 'phone' ? (
          <PhoneInput
            label="New phone number"
            value={value}
            onChangeText={setValue}
            kind={phoneKind}
            onKindChange={setPhoneKind}
            error={startFailure?.field === 'value' ? startFailure.message : submitted ? valueError : null}
            editable={!start.isPending}
          />
        ) : (
          <Input
            label="New email"
            icon="mail-outline"
            value={value}
            onChangeText={setValue}
            keyboardType="email-address"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            placeholder="you@example.com"
            maxLength={254}
            error={startFailure?.field === 'value' ? startFailure.message : submitted ? valueError : null}
            editable={!start.isPending}
          />
        )}
        <PasswordInput
          label="Current password"
          value={password}
          onChangeText={setPassword}
          hint="So nobody else can change this on your phone."
          error={startFailure?.field === 'currentPassword' ? startFailure.message : submitted ? passwordError : null}
          editable={!start.isPending}
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        <Button label="Send code" onPress={submit} loading={start.isPending} disabled={cooldown.secondsLeft > 0 && !!startFailure?.retryAfterSec} fullWidth />
      </>
    );
  }

  const submitCode = () => {
    setSubmitted(true);
    if (codeError || confirm.isPending) return;
    confirm.mutate(pending.value);
  };
  const back = () => {
    setPending(null);
    setCode('');
    setSubmitted(false);
    start.reset();
    confirm.reset();
  };

  return (
    <>
      <Text color="muted">
        {pending.sent.sentTo ? copy.sentTo(pending.sent.sentTo) : copy.sentFallback} It works for 10 minutes.
      </Text>
      {startFailure ? <Banner tone="danger" message={startFailure.message} /> : null}
      {confirmFailure && confirmFailure.field !== 'code' ? <Banner tone="danger" message={confirmFailure.message} /> : null}
      <OtpStep
        code={code}
        onChangeCode={(next) => {
          setCode(next);
          if (confirm.error) confirm.reset();
        }}
        error={confirmFailure?.field === 'code' ? confirmFailure.message : submitted ? codeError : null}
        sent={pending.sent}
        secondsLeft={cooldown.secondsLeft}
        onResend={() => {
          confirm.reset();
          start.mutate(pending.value);
        }}
        resending={start.isPending}
        disabled={confirm.isPending}
      />
      <Button label="Confirm" onPress={submitCode} loading={confirm.isPending} fullWidth />
      <Button label={copy.other} variant="ghost" onPress={back} disabled={confirm.isPending} fullWidth />
    </>
  );
}
