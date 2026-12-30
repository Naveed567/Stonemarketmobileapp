import { useState } from 'react';
import { View } from 'react-native';

import { errorMessage } from '@/api';
import { guestPhone } from '@/features/buyer/kit';
import { haptic } from '@/lib/haptics';
import { makeStyles } from '@/theme';
import { Button, Card, Icon, Input, Text, showToast } from '@/ui';

import { useStoneNotify } from '../api';

/**
 * "Tell me when it's back" on a stone hub with no live stock — a lead for the
 * StoneMarket desk (`POST /api/stones/:slug/notify`). No account needed.
 */
export function NotifyMeForm({ slug, stoneName }: { slug: string; stoneName: string }) {
  const s = useStyles();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [tried, setTried] = useState(false);
  const notify = useStoneNotify(slug);

  const apiPhone = guestPhone(phone);
  const phoneError = !tried ? null : !phone.trim() ? 'Enter your phone number' : !apiPhone ? 'Enter a mobile number like 0300 1234567, or with a country code (+971 …)' : null;

  const submit = () => {
    setTried(true);
    if (!apiPhone || notify.isPending) return;
    notify.mutate(
      { phone: apiPhone, name: name.trim().slice(0, 80) || undefined },
      {
        onSuccess: () => {
          haptic('success');
          showToast({ kind: 'success', message: 'Noted — we will message you.' });
        },
        onError: (e) => showToast({ kind: 'error', message: errorMessage(e) }),
      },
    );
  };

  if (notify.isSuccess)
    return (
      <Card style={s.done}>
        <Icon name="checkmark-circle" size={32} color="brand" />
        <Text variant="bodyStrong" align="center">
          Noted — we will message you when {stoneName} is back in stock.
        </Text>
      </Card>
    );

  return (
    <Card style={s.form}>
      <View style={s.head}>
        <Icon name="notifications-outline" size={20} color="brand" />
        <Text variant="subheading" style={s.flex}>
          No {stoneName} in stock right now
        </Text>
      </View>
      <Text color="muted">Leave your number and the StoneMarket team will tell you the moment a seller lists it — or call you with the closest alternative.</Text>
      <Input label="Your name" optional value={name} onChangeText={setName} maxLength={80} autoComplete="name" textContentType="name" autoCapitalize="words" returnKeyType="next" />
      <Input
        label="Phone number"
        placeholder="0300 1234567"
        value={phone}
        onChangeText={setPhone}
        error={phoneError}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={20}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Button label="Notify me" icon="notifications-outline" onPress={submit} loading={notify.isPending} disabled={notify.isPending} />
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  form: { gap: t.spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  done: { alignItems: 'center', gap: t.spacing.sm, backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
}));
