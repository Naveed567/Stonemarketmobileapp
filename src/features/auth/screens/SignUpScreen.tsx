import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { errorMessage, isApiError } from '@/api';
import { phoneKindOf, phoneProblem, toApiPhone, type PhoneKind } from '@/lib/phone';
import { href, openWeb, resetTo, webUrl } from '@/navigation/links';
import { appRoutes, homeFor } from '@/navigation/route-map';
import { completeSignIn } from '@/session';
import { Banner, Button, Input, PasswordInput, PhoneInput, Text, showToast } from '@/ui';

import { register } from '../api';
import { AuthScaffold } from '../AuthScaffold';
import { TextLink } from '../TextLink';
import { ROLE_COPY, useAuthParams } from '../useAuthRole';
import { isPhoneTaken, nameProblem, newPasswordProblem } from '../validation';

/**
 * Account sign-up for a buyer or a seller. The seller form is account-only,
 * like the web: the business profile, product lines, documents and terms are
 * the onboarding wizard that follows.
 */
export function SignUpScreen() {
  const router = useRouter();
  const { role, phone: prefill } = useAuthParams();
  const copy = ROLE_COPY[role];

  const [name, setName] = useState('');
  const [phone, setPhone] = useState(prefill);
  const [kind, setKind] = useState<PhoneKind>(() => phoneKindOf(prefill));
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const errors = { name: nameProblem(name), phone: phoneProblem(phone, kind), password: newPasswordProblem(password) };

  const mutation = useMutation({
    mutationFn: async () => {
      const response = await register({ name: name.trim(), phone: toApiPhone(phone, kind) as string, password, role });
      return { ...completeSignIn(response, role), claimed: response.claimed === true };
    },
    onSuccess: ({ role: signedInAs, claimed }) => {
      if (claimed) showToast({ kind: 'success', message: 'Password saved. Your earlier inquiries are in your account.' });
      // A new seller goes straight to "Complete your seller profile" (the dashboard sends unverified sellers there too).
      resetTo(router, signedInAs === 'seller' ? appRoutes.sellerOnboarding : homeFor(signedInAs));
    },
  });

  const taken = isApiError(mutation.error) && isPhoneTaken(mutation.error.message);

  const submit = () => {
    setSubmitted(true);
    if (errors.name || errors.phone || errors.password) return;
    mutation.mutate();
  };

  return (
    <AuthScaffold
      eyebrow={copy.eyebrow}
      title={role === 'seller' ? 'Start selling' : 'Create your account'}
      subtitle={
        role === 'seller'
          ? 'Create your seller account first. You will add your business details next — listing is free.'
          : 'Save listings, send inquiries and follow your orders in one place.'
      }
      footer={<TextLink lead="Already have an account?" label="Sign in" onPress={() => router.replace(href(appRoutes.signIn(role, phone)))} />}
    >
      {mutation.error ? (
        <Banner
          tone="danger"
          message={errorMessage(mutation.error)}
          actionLabel={taken ? 'Sign in instead' : undefined}
          onAction={taken ? () => router.replace(href(appRoutes.signIn(role, phone))) : undefined}
        />
      ) : null}
      <Input
        label="Your name"
        icon="person-outline"
        value={name}
        onChangeText={setName}
        error={submitted ? errors.name : null}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
        returnKeyType="next"
        maxLength={80}
      />
      <PhoneInput
        value={phone}
        onChangeText={setPhone}
        kind={kind}
        onKindChange={setKind}
        error={submitted ? errors.phone : null}
        hint="You will sign in with this number."
        returnKeyType="next"
      />
      <PasswordInput
        mode="new"
        value={password}
        onChangeText={setPassword}
        error={submitted ? errors.password : null}
        hint="At least 8 characters, not only digits."
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label={role === 'seller' ? 'Create seller account' : 'Create account'} onPress={submit} loading={mutation.isPending} />
      <Text variant="caption" align="center">
        By continuing you agree to how StoneMarket handles your details —{' '}
        <Text variant="caption" color="brand" accessibilityRole="link" onPress={() => void openWeb(webUrl('buyer', '/privacy'))}>
          read the privacy policy
        </Text>
        .
      </Text>
    </AuthScaffold>
  );
}
