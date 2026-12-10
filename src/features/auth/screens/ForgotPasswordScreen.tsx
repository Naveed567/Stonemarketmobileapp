import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { errorMessage } from '@/api';
import { useMobileConfig } from '@/config/hooks';
import { phoneKindOf, phoneProblem, toApiPhone, type PhoneKind } from '@/lib/phone';
import { href, openExternal, resetTo, whatsappUrl } from '@/navigation/links';
import { appRoutes, homeFor } from '@/navigation/route-map';
import { completeSignIn } from '@/session';
import { Banner, Button, OtpInput, PasswordInput, PhoneInput, ResendButton, Text, showToast, useCountdown } from '@/ui';

import { forgotConfirm, forgotStart, requestSupportReset, type ForgotStartResponse } from '../api';
import { AuthScaffold } from '../AuthScaffold';
import { TextLink } from '../TextLink';
import { useAuthParams } from '../useAuthRole';
import { newPasswordProblem, otpProblem } from '../validation';

type Step = 'phone' | 'code' | 'support';

/**
 * Forgot password by SMS code: phone → code + new password → signed in
 * (`/api/auth/forgot/start` → `/forgot/confirm`). When the API cannot send
 * codes (`{ fallback: true }`) the screen offers the support path instead.
 */
export function ForgotPasswordScreen() {
  const router = useRouter();
  const { role, phone: prefill } = useAuthParams();
  const { config } = useMobileConfig();

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState(prefill);
  const [kind, setKind] = useState<PhoneKind>(() => phoneKindOf(prefill));
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [sent, setSent] = useState<ForgotStartResponse | null>(null);
  const cooldown = useCountdown();

  const apiPhone = toApiPhone(phone, kind);
  const phoneError = phoneProblem(phone, kind);
  const codeError = otpProblem(code);
  const passwordError = newPasswordProblem(password);

  const start = useMutation({
    mutationFn: () => forgotStart(apiPhone as string),
    onSuccess: (response) => {
      setSubmitted(false);
      if (response.fallback) {
        setStep('support');
        return;
      }
      setSent(response);
      cooldown.restart(response.cooldownSec ?? 60);
      setStep('code');
    },
  });

  const confirm = useMutation({
    mutationFn: async () => completeSignIn(await forgotConfirm({ phone: apiPhone as string, code, newPassword: password }), role),
    onSuccess: ({ role: signedInAs }) => {
      showToast({ kind: 'success', message: 'Password changed. You are signed in.' });
      resetTo(router, homeFor(signedInAs));
    },
  });

  const support = useMutation({ mutationFn: () => requestSupportReset(apiPhone as string) });

  if (step === 'phone') {
    return (
      <AuthScaffold
        title="Reset your password"
        subtitle="Enter the phone number of your account. We will text you a 6-digit code."
        footer={<TextLink lead="Remembered it?" label="Back to sign in" onPress={() => router.back()} />}
      >
        {start.error ? <Banner tone="danger" message={errorMessage(start.error)} /> : null}
        <PhoneInput
          value={phone}
          onChangeText={setPhone}
          kind={kind}
          onKindChange={setKind}
          error={submitted ? phoneError : null}
          returnKeyType="go"
          onSubmitEditing={() => {
            setSubmitted(true);
            if (!phoneError) start.mutate();
          }}
        />
        <Button
          label="Send code"
          loading={start.isPending}
          onPress={() => {
            setSubmitted(true);
            if (!phoneError) start.mutate();
          }}
        />
      </AuthScaffold>
    );
  }

  if (step === 'support') {
    const whatsapp = config.whatsappNumber;
    return (
      <AuthScaffold title="Ask support for a reset" subtitle="Codes by SMS are not available right now. The StoneMarket team can reset your password for you.">
        {support.isSuccess ? (
          <Banner tone="success" title="Request sent" message={support.data?.message ?? 'The StoneMarket team will contact you with a reset link.'} />
        ) : null}
        {support.error ? <Banner tone="danger" message={errorMessage(support.error)} /> : null}
        {role === 'seller' && !support.isSuccess ? (
          <Button label="Request a reset link" icon="mail-outline" loading={support.isPending} onPress={() => support.mutate()} />
        ) : null}
        {whatsapp ? (
          <Button
            label="Message StoneMarket on WhatsApp"
            icon="logo-whatsapp"
            variant="secondary"
            onPress={() => void openExternal(whatsappUrl(whatsapp, 'Hello StoneMarket, I need help resetting my password.'))}
          />
        ) : null}
        <Button label="Back to sign in" variant="ghost" onPress={() => router.replace(href(appRoutes.signIn(role, phone)))} />
      </AuthScaffold>
    );
  }

  const submitCode = () => {
    setSubmitted(true);
    if (codeError || passwordError) return;
    confirm.mutate();
  };

  return (
    <AuthScaffold
      title="Enter the code"
      subtitle={sent?.message ?? `If an account exists for this number, we sent a code${sent?.sentTo ? ` to ${sent.sentTo}` : ''}.`}
      footer={
        <>
          <TextLink label="Use a different number" onPress={() => setStep('phone')} />
          <TextLink lead="Didn't get a code?" label="Ask support" onPress={() => setStep('support')} />
        </>
      }
    >
      {confirm.error ? <Banner tone="danger" message={errorMessage(confirm.error)} /> : null}
      {__DEV__ && sent?.devCode ? (
        <Banner tone="warning" title="Development only" message={`Dev: code is ${sent.devCode}`} actionLabel="Fill it in" onAction={() => setCode(sent.devCode ?? '')} />
      ) : null}
      <OtpInput value={code} onChangeText={setCode} error={submitted ? codeError : null} autoFocus />
      <ResendButton secondsLeft={cooldown.secondsLeft} loading={start.isPending} onPress={() => start.mutate()} />
      <PasswordInput
        mode="new"
        label="New password"
        value={password}
        onChangeText={setPassword}
        error={submitted ? passwordError : null}
        hint="At least 8 characters, not only digits."
        returnKeyType="go"
        onSubmitEditing={submitCode}
      />
      <Button label="Change password and sign in" onPress={submitCode} loading={confirm.isPending} />
      <Text variant="caption" align="center">
        The code works for 10 minutes. Changing your password signs you out on other devices.
      </Text>
    </AuthScaffold>
  );
}
