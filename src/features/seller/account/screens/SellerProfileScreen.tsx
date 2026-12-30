import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { saveProfile, useAccount } from '@/features/account/api';
import { accountErrorOf } from '@/features/account/logic/errors';
import { PROFILE_LIMITS, lockReason, profileFormOf, profilePatch, profileProblems, type ProfileFieldKey, type ProfileForm } from '@/features/account/logic/profile';
import type { Account } from '@/features/account/types';
import { haptic } from '@/lib/haptics';
import { makeStyles } from '@/theme';
import { Badge, Banner, Button, Icon, Input, Screen, Text, showToast, type BadgeTone, type InputProps } from '@/ui';
import { countryName } from '@shared/seller-schema';

import { FormSkeleton, QueryView, Section, StackHeader, useUnsavedGuard } from '../../kit';
import { sellerRoutes } from '../../routes';

/** Shown when the API sends no reason of its own. */
const LOCKED_FALLBACK = 'Contact StoneMarket support to change this.';

const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  verified: { label: 'Verified seller', tone: 'brand' },
  pending: { label: 'Not verified yet', tone: 'info' },
  rejected: { label: 'Not approved', tone: 'danger' },
};

interface FieldCopy {
  label: string;
  hint?: string;
  optional?: boolean;
  input?: Partial<InputProps>;
}

/** The web account page's labels and hints. */
const COPY: Record<ProfileFieldKey, FieldCopy> = {
  name: { label: 'Your name', input: { autoCapitalize: 'words', autoComplete: 'name', textContentType: 'name' } },
  businessName: { label: 'Business name', input: { autoCapitalize: 'words' } },
  contactName: { label: 'Contact person', optional: true, input: { autoCapitalize: 'words' } },
  city: { label: 'City', input: { autoCapitalize: 'words' } },
  marketArea: { label: 'Address / market area', input: { placeholder: 'e.g. Marble Market, Ring Road' } },
  whatsappNumber: { label: 'WhatsApp number', hint: 'The StoneMarket team uses it to reach you. It is not your login number.', input: { keyboardType: 'phone-pad', inputMode: 'tel' } },
  website: { label: 'Website', optional: true, input: { autoCapitalize: 'none', autoCorrect: false, keyboardType: 'url', inputMode: 'url', placeholder: 'example.com' } },
  description: { label: 'About your business', optional: true, input: { multiline: true } },
};

const BUSINESS_FIELDS: readonly ProfileFieldKey[] = ['businessName', 'contactName', 'city', 'marketArea', 'whatsappNumber', 'website', 'description'];

/**
 * Business profile (`/dashboard/account/profile`) — the web account page's
 * Profile card: how StoneMarket knows the seller and the business. Fields the
 * API marks `locked` (country, price currency, and the business name once
 * verified) are read-only with the API's reason; the rest are saved through
 * `PUT /api/account/profile`, changed fields only.
 */
export function SellerProfileScreen() {
  const account = useAccount('seller');
  if (account.data) return <ProfileFormView account={account.data} />;
  return (
    <Screen mode="fixed" header={<StackHeader title="Business profile" fallback={sellerRoutes.account} />}>
      <QueryView query={account} skeleton={<FormSkeleton />}>
        {() => null}
      </QueryView>
    </Screen>
  );
}

function ProfileFormView({ account }: { account: Account }) {
  const s = useStyles();
  const [form, setForm] = useState<ProfileForm>(() => profileFormOf(account));
  const [submitted, setSubmitted] = useState(false);
  const profile = account.profile;
  const problems = profileProblems(account, form);
  const patch = profilePatch(account, form);
  const dirty = Object.keys(patch).length > 0;
  const status = profile ? STATUS[profile.verificationStatus] : null;

  const save = useMutation({
    mutationFn: () => saveProfile('seller', patch),
    onSuccess: (res) => {
      // the API canonicalises some values (city, website) — show what was stored
      setForm(profileFormOf(res.account));
      setSubmitted(false);
      haptic('success');
      showToast({ kind: 'success', message: res.changed.length ? 'Profile saved.' : 'Nothing to save.' });
    },
  });
  useUnsavedGuard(dirty && !save.isPending);
  const failure = save.error ? accountErrorOf('profile', save.error) : null;

  const submit = () => {
    setSubmitted(true);
    if (Object.keys(problems).length || !dirty) return;
    save.mutate();
  };
  const undo = () => {
    setForm(profileFormOf(account));
    setSubmitted(false);
    save.reset();
  };

  const field = (key: ProfileFieldKey) => {
    const copy = COPY[key];
    const locked = lockReason(account, key);
    if (locked) return <LockedField key={key} label={copy.label} value={form[key]} reason={locked} />;
    return (
      <View key={key}>
        <Input
          label={copy.label}
          hint={copy.hint}
          optional={copy.optional}
          value={form[key]}
          onChangeText={(text) => setForm((f) => ({ ...f, [key]: text }))}
          error={submitted ? problems[key] : null}
          maxLength={PROFILE_LIMITS[key]}
          editable={!save.isPending}
          {...copy.input}
        />
        {key === 'description' ? (
          <Text variant="caption" align="right">
            {form.description.length}/{PROFILE_LIMITS.description}
          </Text>
        ) : null}
      </View>
    );
  };

  return (
    <Screen
      mode="form"
      header={<StackHeader title="Business profile" fallback={sellerRoutes.account} right={status ? <Badge label={status.label} tone={status.tone} icon={profile?.verificationStatus === 'verified' ? 'shield-checkmark' : undefined} /> : undefined} />}
      footer={
        <View style={s.footer}>
          {dirty ? <Button label="Undo changes" variant="secondary" onPress={undo} disabled={save.isPending} style={s.flex} /> : null}
          <Button label="Save profile" onPress={submit} loading={save.isPending} disabled={!dirty} style={s.flex} />
        </View>
      }
      contentStyle={s.content}
    >
      <Text color="muted">How StoneMarket knows you and your business. Buyers never see your contact details.</Text>
      {failure ? <Banner tone="danger" message={failure.message} /> : null}

      <Section title="You">{field('name')}</Section>

      {profile ? (
        <>
          <Section title="Your business">{BUSINESS_FIELDS.map(field)}</Section>
          <Section title="Set by StoneMarket" hint="These cannot be changed from the app.">
            <LockedField label="Country" value={countryName(profile.country)} reason={lockReason(account, 'country') ?? LOCKED_FALLBACK} />
            <LockedField label="Price currency" value={profile.currency} reason={lockReason(account, 'currency') ?? LOCKED_FALLBACK} />
          </Section>
        </>
      ) : (
        <Banner tone="info" message="Your business details appear here once you have filled in your seller profile." />
      )}
    </Screen>
  );
}

/** A value the seller cannot change here, with the reason the API gives. */
function LockedField({ label, value, reason }: { label: string; value: string; reason: string }) {
  const s = useStyles();
  return (
    <View style={s.locked} accessible accessibilityLabel={`${label}: ${value || 'not set'}. Read-only. ${reason}`}>
      <Text variant="label">{label}</Text>
      <View style={s.lockedBox}>
        <Icon name="lock-closed" size={16} color="subtle" />
        <Text variant="bodyStrong" color="muted" numberOfLines={2} style={s.flex}>
          {value || '—'}
        </Text>
      </View>
      <Text variant="caption">{reason}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.sm, paddingBottom: t.spacing.huge },
  footer: { flexDirection: 'row', gap: t.spacing.sm },
  flex: { flex: 1 },
  locked: { gap: t.spacing.xs + 2 },
  lockedBox: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    borderRadius: t.radii.md,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surfaceAlt,
  },
}));
