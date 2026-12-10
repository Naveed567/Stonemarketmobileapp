import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { errorMessage, isApiError } from '@/api';
import { phoneKindOf, phoneProblem, toApiPhone, type PhoneKind } from '@/lib/phone';
import { href, resetTo } from '@/navigation/links';
import { appRoutes, homeFor } from '@/navigation/route-map';
import { completeSignIn } from '@/session';
import { Banner, Button, PasswordInput, PhoneInput, showToast } from '@/ui';

import { login } from '../api';
import { AuthScaffold } from '../AuthScaffold';
import { TextLink } from '../TextLink';
import { ROLE_COPY, useAuthParams } from '../useAuthRole';
import { currentPasswordProblem, isNoPasswordYet } from '../validation';

/** Phone + password sign-in for either mode. The account's own role decides where it lands. */
export function SignInScreen() {
  const router = useRouter();
  const { role, phone: prefill } = useAuthParams();
  const copy = ROLE_COPY[role];

  const [phone, setPhone] = useState(prefill);
  const [kind, setKind] = useState<PhoneKind>(() => phoneKindOf(prefill));
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const phoneError = phoneProblem(phone, kind);
  const passwordError = currentPasswordProblem(password);

  const mutation = useMutation({
    // completeSignIn runs inside the mutation so "no token" / "admin account" surface as the form error.
    mutationFn: async () => completeSignIn(await login({ phone: toApiPhone(phone, kind) as string, password }), role),
    onSuccess: ({ role: signedInAs, switched }) => {
      if (switched)
        showToast({ kind: 'info', message: signedInAs === 'seller' ? 'This is a seller account — opening Seller mode.' : 'This is a buyer account — opening Buyer mode.' });
      resetTo(router, homeFor(signedInAs));
    },
  });

  // A guest-inquiry account has no password yet: signing up with the same number claims it.
  const noPasswordYet = isApiError(mutation.error) && isNoPasswordYet(mutation.error.message);
  const formError = mutation.error && !noPasswordYet ? errorMessage(mutation.error) : null;

  const submit = () => {
    setSubmitted(true);
    if (phoneError || passwordError) return;
    mutation.mutate();
  };

  return (
    <AuthScaffold
      eyebrow={copy.eyebrow}
      title="Welcome back"
      subtitle={role === 'seller' ? 'Sign in to manage your listings, inquiries and orders.' : 'Sign in to save listings and follow your inquiries.'}
      footer={
        <>
          <TextLink lead="New to StoneMarket?" label="Create an account" onPress={() => router.push(href(appRoutes.signUp(role)))} />
          <TextLink label={copy.otherLabel} onPress={() => router.replace(href(appRoutes.signIn(copy.other)))} />
        </>
      }
    >
      {noPasswordYet ? (
        <Banner
          tone="info"
          title="Finish setting up your account"
          message="You sent an inquiry with this number but have not chosen a password yet. Create one and your inquiries stay with you."
          actionLabel="Create a password"
          onAction={() => router.push(href(appRoutes.signUp('buyer', phone)))}
        />
      ) : null}
      {formError ? <Banner tone="danger" message={formError} /> : null}
      <PhoneInput
        value={phone}
        onChangeText={setPhone}
        kind={kind}
        onKindChange={setKind}
        error={submitted ? phoneError : null}
        returnKeyType="next"
      />
      <PasswordInput value={password} onChangeText={setPassword} error={submitted ? passwordError : null} returnKeyType="go" onSubmitEditing={submit} />
      <TextLink label="Forgot your password?" onPress={() => router.push(href(appRoutes.forgotPassword(role, phone)))} />
      <Button label="Sign in" onPress={submit} loading={mutation.isPending} />
    </AuthScaffold>
  );
}
