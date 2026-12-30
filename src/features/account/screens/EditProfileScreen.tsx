import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { useGoBack } from '@/features/buyer/kit';
import { accountFor } from '@/navigation/route-map';
import type { Role } from '@/session';
import { makeStyles } from '@/theme';
import { Banner, Button, Card, Icon, Input, Text, showToast, type InputProps } from '@/ui';

import { saveProfile } from '../api';
import { AccountFrame, WithAccount, useAccountRole } from '../components/AccountFrame';
import { accountErrorOf } from '../logic/errors';
import { PROFILE_LIMITS, lockReason, lockedFacts, profileFieldsOf, profileFormOf, profilePatch, profileProblems, type ProfileFieldKey, type ProfileForm } from '../logic/profile';
import type { Account } from '../types';

interface FieldCopy {
  label: string;
  hint?: string;
  optional?: boolean;
  input?: Partial<InputProps>;
}

/** Labels follow the account the API returned: with a business profile, "City" is the business's city. */
const fieldCopy = (key: ProfileFieldKey, hasBusiness: boolean): FieldCopy => {
  switch (key) {
    case 'name':
      return { label: 'Your name', input: { autoCapitalize: 'words', autoComplete: 'name', textContentType: 'name' } };
    case 'city':
      return hasBusiness
        ? { label: 'City', input: { autoCapitalize: 'words' } }
        : { label: 'City', optional: true, hint: 'Used to show you stone near you first.', input: { autoCapitalize: 'words' } };
    case 'businessName':
      return { label: 'Business name', input: { autoCapitalize: 'words' } };
    case 'contactName':
      return { label: 'Contact person', optional: true, input: { autoCapitalize: 'words' } };
    case 'marketArea':
      return { label: 'Market or area', optional: true, hint: 'The market, road or industrial area you work from.' };
    case 'whatsappNumber':
      return { label: 'WhatsApp number', hint: 'The StoneMarket team reaches you on this number. Buyers never see it.', input: { keyboardType: 'phone-pad', inputMode: 'tel' } };
    case 'description':
      return { label: 'About your business', optional: true, input: { multiline: true } };
    case 'website':
      return { label: 'Website', optional: true, input: { autoCapitalize: 'none', autoCorrect: false, keyboardType: 'url', inputMode: 'url', placeholder: 'example.com' } };
  }
};

/** Edit profile (`/account/profile`): the fields the API lets this account change; read-only ones show why. */
export function EditProfileScreen({ role: roleProp }: { role?: Role }) {
  const role = useAccountRole(roleProp);
  return (
    <AccountFrame role={role} title="Edit profile" guest={{ icon: 'person-circle-outline', title: 'Sign in to edit your profile', message: 'Your name and city are kept with your account.' }}>
      <WithAccount role={role} skeletonRows={3}>
        {(account) => <ProfileFormView role={role} account={account} />}
      </WithAccount>
    </AccountFrame>
  );
}

function ProfileFormView({ role, account }: { role: Role; account: Account }) {
  const s = useStyles();
  const goBack = useGoBack(accountFor(role));
  const [form, setForm] = useState<ProfileForm>(() => profileFormOf(account));
  const [submitted, setSubmitted] = useState(false);

  const hasBusiness = !!account.profile;
  const problems = profileProblems(account, form);
  const patch = profilePatch(account, form);
  const dirty = Object.keys(patch).length > 0;
  const facts = lockedFacts(account);

  const save = useMutation({
    mutationFn: () => saveProfile(role, patch),
    onSuccess: (res) => {
      // the API canonicalises some values (city) — show what was stored
      setForm(profileFormOf(res.account));
      setSubmitted(false);
      showToast({ kind: 'success', message: res.changed.length ? 'Profile saved.' : 'Nothing changed.' });
      goBack();
    },
  });
  const failure = save.error ? accountErrorOf('profile', save.error) : null;

  const submit = () => {
    setSubmitted(true);
    if (Object.keys(problems).length || !dirty) return;
    save.mutate();
  };

  return (
    <>
      {failure ? <Banner tone="danger" message={failure.message} /> : null}
      {profileFieldsOf(account).map((key) => {
        const copy = fieldCopy(key, hasBusiness);
        const locked = lockReason(account, key);
        if (locked) return <LockedField key={key} label={copy.label} value={form[key]} reason={locked} />;
        return (
          <Input
            key={key}
            label={copy.label}
            hint={copy.hint}
            optional={copy.optional}
            value={form[key]}
            onChangeText={(text) => setForm((f) => ({ ...f, [key]: text }))}
            error={submitted ? problems[key] : null}
            maxLength={PROFILE_LIMITS[key] + 20}
            editable={!save.isPending}
            {...copy.input}
          />
        );
      })}
      {facts.length ? (
        <View style={s.facts}>
          {facts.map((fact) => (
            <LockedField key={fact.key} label={fact.label} value={fact.value} reason={fact.reason} />
          ))}
        </View>
      ) : null}
      <Button label="Save changes" onPress={submit} loading={save.isPending} disabled={!dirty} fullWidth />
      {!dirty ? (
        <Text variant="caption" align="center">
          Change something above to save it.
        </Text>
      ) : null}
    </>
  );
}

/** A value the account cannot change here, with the reason the API gives. */
function LockedField({ label, value, reason }: { label: string; value: string; reason: string }) {
  const s = useStyles();
  return (
    <Card style={s.locked} accessibilityLabel={`${label}: ${value}. ${reason}`}>
      <View style={s.lockedHead}>
        <Text variant="label" color="muted">
          {label}
        </Text>
        <Icon name="lock-closed" size={14} color="subtle" />
      </View>
      <Text variant="bodyStrong">{value || '—'}</Text>
      <Text variant="caption">{reason}</Text>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  facts: { gap: t.spacing.md },
  locked: { gap: t.spacing.xs, backgroundColor: t.colors.surfaceAlt },
  lockedHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs + 2 },
}));
