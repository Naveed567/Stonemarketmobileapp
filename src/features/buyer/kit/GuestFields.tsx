import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Input, Text } from '@/ui';

import type { GuestContact, GuestProblems } from './guest';

export interface GuestFieldsProps {
  value: GuestContact;
  onChange: (value: GuestContact) => void;
  /** From `guestProblems(value)` — pass only after the first submit attempt. */
  problems?: GuestProblems;
  /** Show the optional city field (stored on a new account only). */
  withCity?: boolean;
  /** Called before leaving for the sign-in screen (close the sheet). */
  onSignIn?: () => void;
}

/**
 * Name + phone for a signed-out buyer — the "no account needed" path of every
 * inquiry, RFQ and booking form. Render it only while `useIsSignedIn('buyer')`
 * is false; build the request body with `guestBody(signedIn, value)`.
 */
export function GuestFields({ value, onChange, problems, withCity = false, onSignIn }: GuestFieldsProps) {
  const s = useStyles();
  const router = useRouter();
  return (
    <View style={s.root}>
      <Input
        label="Your name"
        value={value.name}
        onChangeText={(name) => onChange({ ...value, name })}
        error={problems?.name}
        maxLength={80}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
        returnKeyType="next"
      />
      <Input
        label="Phone number"
        icon="call-outline"
        value={value.phone}
        onChangeText={(phone) => onChange({ ...value, phone: phone.replace(/[^\d\s+-]/g, '') })}
        error={problems?.phone}
        hint="StoneMarket replies on this number. It is never shown to sellers."
        placeholder="0300 1234567"
        keyboardType="phone-pad"
        inputMode="tel"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={20}
      />
      {withCity ? <Input label="City" optional value={value.city ?? ''} onChangeText={(city) => onChange({ ...value, city })} maxLength={60} autoCapitalize="words" /> : null}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Already have an account? Sign in"
        hitSlop={8}
        onPress={() => {
          onSignIn?.();
          router.push(href(appRoutes.signIn('buyer')));
        }}
        style={s.signIn}
      >
        <Text variant="label" color="muted">
          Already have an account?{' '}
          <Text variant="label" color="brand">
            Sign in
          </Text>
        </Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.md },
  signIn: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' },
}));
