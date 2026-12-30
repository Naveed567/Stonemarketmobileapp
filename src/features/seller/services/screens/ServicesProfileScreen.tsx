import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { errorMessage } from '@/api';
import { MediaEditor, videoLimitText } from '@/features/media';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, Button, Input, Screen, Select, Text, showToast } from '@/ui';
import { FIXER_LIMITS } from '@shared/fixers-schema';
import { SERVICES_TERMS } from '@shared/seller-schema';

import { useSeller } from '../../hooks';
import { ChoiceChips, FormSkeleton, LineGate, MultiChips, QueryView, Section, StackHeader, useUnsavedGuard } from '../../kit';
import { sellerRoutes } from '../../routes';
import { useMyFixer, useSaveFixer, useSubmitFixer } from '../api';
import {
  PROFILE_LIMITS,
  availabilityOptions,
  canSubmitProfile,
  emptyProfileForm,
  firstError,
  isLive,
  languageOptions,
  profileFormFromRow,
  profilePayload,
  rateUnitOptions,
  ruleOf,
  sameProfileForm,
  savedMessage,
  serviceTypeOptions,
  specialityOptions,
  typeChangeWarning,
  validateProfile,
  withServiceType,
  type ProfileErrors,
  type ProfileForm,
} from '../profile-model';
import type { MyFixer } from '../types';

function Editor({ initial }: { initial: MyFixer | null }) {
  const s = useStyles();
  const router = useRouter();
  const { profile } = useSeller();
  const query = useMyFixer();
  /** The profile as the API has it now (null until the first save creates it). */
  const fixer = query.data?.fixer ?? initial;

  const [form, setForm] = useState<ProfileForm>(() => (initial ? profileFormFromRow(initial) : emptyProfileForm()));
  const [saved, setSaved] = useState<ProfileForm>(form);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [leaving, setLeaving] = useState(false);
  const saveM = useSaveFixer();
  const submitM = useSubmitFixer();
  const [submitting, setSubmitting] = useState(false);
  const busy = saveM.isPending || submitting;

  const dirty = !sameProfileForm(form, saved);
  useUnsavedGuard(dirty && !leaving);
  // Leave only after the guard has seen the saved state (it reads `dirty` from the last render).
  useEffect(() => {
    if (!leaving) return;
    if (router.canGoBack()) router.back();
    else router.replace(href(sellerRoutes.services));
  }, [leaving, router]);

  const set = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /** Validates and writes the profile; null when the form has errors. Throws the API's error. */
  const persist = async (): Promise<MyFixer | null> => {
    const problems = validateProfile(form);
    setErrors(problems);
    const first = firstError(problems);
    if (first) {
      showToast({ kind: 'error', message: first });
      return null;
    }
    const snapshot = form;
    const wasNew = !fixer;
    const out = await saveM.mutateAsync(profilePayload(snapshot));
    setSaved(snapshot);
    showToast({ kind: 'success', message: savedMessage(wasNew, fixer?.status) });
    const reset = Number(out.itemsReset) || 0;
    if (reset > 0)
      showToast({
        kind: 'info',
        message: `${reset} portfolio item${reset === 1 ? '' : 's'} need${reset === 1 ? 's' : ''} re-tagging under the new type.`,
        actionLabel: 'Open Portfolio',
        onAction: () => router.push(href(sellerRoutes.servicesPortfolio)),
        durationMs: 8000,
      });
    return out.fixer;
  };

  const save = async () => {
    try {
      await persist();
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'Could not save.') });
    }
  };

  const typeWarning = typeChangeWarning(fixer, form.serviceType);
  /** A type change resets the portfolio's review — ask first. */
  const guarded = (run: () => void) => {
    if (!typeWarning) return run();
    Alert.alert('Change your service type?', typeWarning, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Save changes', onPress: run },
    ]);
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      let current = fixer;
      if (!current || dirty) {
        current = await persist();
        if (!current) return;
      }
      if (canSubmitProfile(current)) await submitM.mutateAsync();
      showToast({ kind: 'success', message: 'Submitted — StoneMarket will review your profile.' });
      setLeaving(true);
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'Could not submit.') });
    } finally {
      setSubmitting(false);
    }
  };

  /** MediaEditor: the photo and the video need the profile — a new one is created first. */
  const ensureItem = async (): Promise<string | null> => {
    if (fixer) return fixer.id;
    try {
      return (await persist())?.id ?? null;
    } catch (e) {
      showToast({ kind: 'error', message: errorMessage(e, 'Could not save.') });
      return null;
    }
  };

  const rule = ruleOf(form);
  const live = isLive(fixer);
  const showSubmit = !fixer || canSubmitProfile(fixer);
  const profileMedia = (fixer?.media ?? []).filter((m) => m.kind === 'photo' || m.kind === 'intro_video');
  const accepted = profile?.lineTerms?.find((r) => r.line === 'SERVICES')?.version;

  return (
    <Screen
      mode="form"
      header={<StackHeader title={fixer ? 'Edit provider profile' : 'Create provider profile'} fallback={sellerRoutes.services} />}
      footer={
        <View style={s.footer}>
          <Button
            label={fixer ? (showSubmit ? 'Save draft' : 'Save changes') : 'Save draft'}
            variant={showSubmit ? 'secondary' : 'primary'}
            loading={saveM.isPending && !submitting}
            disabled={busy}
            onPress={() => guarded(() => void save())}
            style={s.footerButton}
          />
          {showSubmit ? <Button label="Submit for review" icon="send" loading={submitting} disabled={busy} onPress={() => guarded(() => void submit())} style={s.footerButton} /> : null}
        </View>
      }
      contentStyle={s.content}
    >
      {fixer?.status === 'rejected' ? (
        <Banner tone="danger" title="Not approved" message={`${fixer.rejectionReason ? `Reason: ${fixer.rejectionReason}\n` : ''}Fix it, save, then submit the profile again.`} />
      ) : null}
      {fixer?.status === 'suspended' ? <Banner tone="danger" message="Your provider page is suspended. Contact StoneMarket support." /> : null}
      {fixer?.status === 'pending_review' ? <Banner tone="info" message="StoneMarket is reviewing your profile. You can still correct it." /> : null}
      {fixer?.status === 'active' ? (
        <Banner tone="info" message={live ? 'Your page stays live while StoneMarket reviews any change you save.' : 'Your profile is approved. StoneMarket reviews any change you save.'} />
      ) : null}
      {fixer?.changesPending ? <Banner tone="warning" message="Changes with StoneMarket for review." /> : null}
      {typeWarning ? <Banner tone="warning" message={typeWarning} /> : null}
      <Text variant="caption">Buyers see your name, work, cities, rates and reviews — never your phone. StoneMarket introduces you after a booking is confirmed.</Text>

      <Section title="What service do you offer?" hint="Your service type and specialities — rates and examples follow from it.">
        <Select
          label="Service type"
          title="Service type"
          value={form.serviceType}
          options={serviceTypeOptions}
          onChange={(v) => {
            setForm((f) => withServiceType(f, v, fixer));
            setErrors((e) => ({ ...e, serviceType: undefined, specialities: undefined, rateUnit: undefined }));
          }}
          error={errors.serviceType}
          searchable={false}
        />
        <MultiChips label="Specialities" hint="Tick everything you do." options={specialityOptions(form)} value={form.specialities} onChange={(v) => set('specialities', v)} error={errors.specialities} />
      </Section>

      <Section title="About you" hint="Your name, team, experience and languages.">
        <Input label="Display name" placeholder="e.g. Ustad Rafiq" value={form.displayName} onChangeText={(v) => set('displayName', v)} maxLength={FIXER_LIMITS.displayNameMax} error={errors.displayName} />
        <Input label="Team name" optional placeholder="e.g. Rafiq & Sons Stone Works" value={form.teamName} onChangeText={(v) => set('teamName', v)} maxLength={PROFILE_LIMITS.teamNameMax} error={errors.teamName} />
        <View style={s.pair}>
          <Input label="Years of experience" optional placeholder="0–60" keyboardType="number-pad" value={form.experienceYears} onChangeText={(v) => set('experienceYears', v)} maxLength={2} error={errors.experienceYears} containerStyle={s.half} />
          {rule.teamSize !== 'hidden' ? (
            <Input label="Team size" optional={rule.teamSize !== 'required'} placeholder="1–200" keyboardType="number-pad" value={form.teamSize} onChangeText={(v) => set('teamSize', v)} maxLength={3} error={errors.teamSize} containerStyle={s.half} />
          ) : null}
        </View>
        <Input
          label="Intro"
          optional
          multiline
          placeholder={rule.introExample}
          value={form.intro}
          onChangeText={(v) => set('intro', v)}
          maxLength={FIXER_LIMITS.introMax}
          error={errors.intro}
          hint={`${form.intro.length} / ${FIXER_LIMITS.introMax}`}
        />
        <MultiChips label="Languages" optional options={languageOptions} value={form.languages} onChange={(v) => set('languages', v)} error={errors.languages} />
      </Section>

      <Section title="Rates & area" hint="Cities you work in, rates and availability.">
        <Input
          label="Cities you work in"
          placeholder="Rawalpindi, Islamabad"
          value={form.cities}
          onChangeText={(v) => set('cities', v)}
          error={errors.cities}
          hint={`Comma-separated, up to ${FIXER_LIMITS.maxCities}.`}
        />
        <Input
          label={rule.areasLabel.replace(/\s*\(optional\)\s*$/i, '')}
          optional
          placeholder={form.serviceType === 'transport_crane' ? 'Karachi → Lahore, GT Road, Motorway' : 'Bahria Town, DHA, Saddar'}
          value={form.areas}
          onChangeText={(v) => set('areas', v)}
          error={errors.areas}
          hint={`Comma-separated, up to ${FIXER_LIMITS.maxAreas}.`}
        />
        <View style={s.pair}>
          <Input label="Rate from (PKR)" optional placeholder="60" keyboardType="number-pad" value={form.rateMin} onChangeText={(v) => set('rateMin', v)} maxLength={10} error={errors.rateMin} containerStyle={s.half} />
          <Input label="Rate to (PKR)" optional placeholder="90" keyboardType="number-pad" value={form.rateMax} onChangeText={(v) => set('rateMax', v)} maxLength={10} error={errors.rateMax} containerStyle={s.half} />
        </View>
        <ChoiceChips label="Per" options={rateUnitOptions(form, fixer)} value={form.rateUnit} onChange={(v) => v && set('rateUnit', v)} error={errors.rateUnit} />
        <Text variant="caption">Leave the rates empty to quote per job — buyers then see “on request”.</Text>
        {rule.materials !== 'hidden' ? (
          <Input
            label={rule.materialsLabel}
            optional={rule.materials !== 'required'}
            placeholder={rule.materialsExample}
            value={form.materialsNote}
            onChangeText={(v) => set('materialsNote', v)}
            maxLength={PROFILE_LIMITS.materialsNoteMax}
            error={errors.materialsNote}
          />
        ) : null}
        <ChoiceChips label="Availability" options={availabilityOptions} value={form.availability} onChange={(v) => v && set('availability', v)} error={errors.availability} />
        <Input
          label="Available from"
          optional
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
          autoCapitalize="none"
          autoCorrect={false}
          value={form.availableFrom}
          onChangeText={(v) => set('availableFrom', v)}
          maxLength={10}
          error={errors.availableFrom}
        />
      </Section>

      <Section title="Photo & intro video" hint="A clear photo of you or your team; the intro video is optional." card={false}>
        <MediaEditor
          target="services-intro"
          itemId={fixer?.id ?? null}
          media={profileMedia}
          onChanged={() => query.refetch()}
          ensureItem={ensureItem}
          photosTitle="Profile photo"
          photosHint="A clear photo of you or your team — buyers book people they can see. Remove it to choose another."
          videoTitle="Intro video"
          videoHint={`Optional — show yourself at work. ${videoLimitText('services')}.`}
          disabled={busy}
        />
      </Section>

      <Section title={SERVICES_TERMS.title}>
        {SERVICES_TERMS.points.map((p) => (
          <Text key={p} variant="caption">
            • {p}
          </Text>
        ))}
        <Text variant="caption" color="subtle">
          Version {SERVICES_TERMS.version} · accepted v{String(accepted ?? SERVICES_TERMS.version)} in your dashboard.
        </Text>
      </Section>
    </Screen>
  );
}

function ProfileLoader() {
  const query = useMyFixer();
  if (query.data) return <Editor initial={query.data.fixer} />;
  return (
    <Screen header={<StackHeader title="Provider profile" fallback={sellerRoutes.services} />} padded={false}>
      <QueryView query={query} skeleton={<FormSkeleton />}>
        {() => null}
      </QueryView>
    </Screen>
  );
}

/** Provider profile form — create and edit (web: `/dashboard/services/profile`). */
export function ServicesProfileScreen() {
  return (
    <LineGate line="services">
      <ProfileLoader />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.md },
  pair: { flexDirection: 'row', gap: t.spacing.md },
  half: { flex: 1 },
  footer: { flexDirection: 'row', gap: t.spacing.md },
  footerButton: { flex: 1 },
}));
