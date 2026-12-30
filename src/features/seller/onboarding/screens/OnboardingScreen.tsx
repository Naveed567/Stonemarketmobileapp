import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { Alert, BackHandler, View } from 'react-native';

import { errorMessage } from '@/api';
import { useFlags } from '@/config/hooks';
import { haptic } from '@/lib/haptics';
import { resetTo } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { signOut, useSessionStore } from '@/session';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Banner, Button, EmptyState, IconButton, Screen, Text, showToast, usePullToRefresh } from '@/ui';
import type { Vertical } from '@shared/seller-schema';
import { ONBOARDING_STEP_LABELS } from '@shared/seller-schema/onboarding';

import { ActionSheet, FormSkeleton, QueryView, StackHeader, useUnsavedGuard, type SheetAction } from '../../kit';
import { sellerRoutes } from '../../routes';
import { forgetDownloadedDocuments, useAcceptTerms, useOnboarding, useSaveBusiness, useSaveLines, useSubmitOnboarding } from '../api';
import { BusinessStep } from '../components/BusinessStep';
import { ChangesBanner } from '../components/ChangesBanner';
import { DocumentsStep } from '../components/DocumentsStep';
import { LinesStep } from '../components/LinesStep';
import { ReviewStep } from '../components/ReviewStep';
import { StepChips, WizardProgress } from '../components/StepChips';
import { TermsStep } from '../components/TermsStep';
import { VerifiedView } from '../components/VerifiedView';
import {
  STEP_INTRO,
  businessFormOf,
  businessPayload,
  canUploadDocs,
  fieldForServerError,
  firstProblem,
  initialStep,
  isLocked,
  isWaiting,
  linesFormOf,
  linesPayload,
  needsBusinessFirst,
  nextStep,
  offeredLines,
  prevStep,
  reviewModeOf,
  sameBusiness,
  sameLines,
  setAnswer,
  shownStep,
  stepDone,
  stepFromParam,
  stepIndex,
  toggleLine,
  validateBusiness,
  validateLines,
  viewOf,
  type BusinessErrors,
  type BusinessForm,
  type LinesForm,
  type WizardStep,
} from '../model';
import type { OnboardingData } from '../types';

const SAVE_FAILED = 'Could not save — check your connection and try again.';

/**
 * Seller onboarding wizard (`/onboarding?step=`): business → what you sell →
 * documents → terms → review. Save-and-continue per step; the API derives the
 * state, so the seller resumes where they left off. After sending it shows
 * "under review" / "not approved" / the team's change request; once verified,
 * the welcome with the way to the dashboard.
 */
export function OnboardingScreen() {
  const query = useOnboarding();
  // Private documents are downloaded to temporary files for previews — gone when the wizard closes.
  useEffect(() => () => forgetDownloadedDocuments(), []);

  const data = query.data;
  if (!data) {
    return (
      <Screen mode="fixed" header={<WizardHeader />}>
        <QueryView query={query} skeleton={<FormSkeleton />}>
          {() => null}
        </QueryView>
      </Screen>
    );
  }
  if (viewOf(data) === 'verified') return <Verified data={data} refetch={query.refetch} />;
  return <Wizard data={data} refetch={query.refetch} checking={query.isFetching} />;
}

/* ───────────────────────── header ───────────────────────── */

/** Title bar with the way out: an unverified seller has no dashboard to go back to, so Back falls to Buyer mode. */
function WizardHeader({ subtitle, onBack }: { subtitle?: string; onBack?: () => void }) {
  const router = useRouter();
  const setMode = useSessionStore((state) => state.setMode);
  const [menu, setMenu] = useState(false);

  const toBuying = () => {
    setMode('buyer');
    resetTo(router, appRoutes.buyerHome);
  };
  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'Your application is saved. Sign in again with your phone number and password to continue.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () =>
          void signOut('seller').finally(() => {
            showToast({ kind: 'info', message: 'You are signed out.' });
            resetTo(router, appRoutes.buyerHome);
          }),
      },
    ]);
  const actions: SheetAction[] = [
    { key: 'buy', label: 'Switch to buying', subtitle: 'Browse StoneMarket — your application stays saved.', icon: 'storefront-outline', onPress: toBuying },
    { key: 'out', label: 'Sign out', icon: 'log-out-outline', tone: 'danger', onPress: confirmSignOut },
  ];

  return (
    <>
      <StackHeader
        title="Seller application"
        subtitle={subtitle}
        onBack={onBack ?? (() => (router.canGoBack() ? router.back() : toBuying()))}
        right={<IconButton icon="ellipsis-horizontal" accessibilityLabel="More options" onPress={() => setMenu(true)} />}
      />
      <ActionSheet visible={menu} actions={actions} onClose={() => setMenu(false)} />
    </>
  );
}

/* ───────────────────────── verified ───────────────────────── */

function Verified({ data, refetch }: { data: OnboardingData; refetch: () => Promise<unknown> }) {
  const refresh = usePullToRefresh(refetch);
  return (
    <Screen header={<StackHeader title="Seller application" fallback={sellerRoutes.home} />} refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}>
      <VerifiedView data={data} />
    </Screen>
  );
}

/* ───────────────────────── the wizard ───────────────────────── */

function Wizard({ data, refetch, checking }: { data: OnboardingData; refetch: () => Promise<{ data?: OnboardingData }>; checking: boolean }) {
  const s = useStyles();
  const focused = useIsFocused();
  const appFlags = useFlags();
  const params = useLocalSearchParams<{ step?: string | string[] }>();
  const param = stepFromParam(params.step);
  const { state, profile } = data;
  const locked = isLocked(state);

  // The step is pinned once chosen (a save must not move the screen by itself); a new `?step=` link moves it.
  const [step, setStep] = useState<WizardStep>(() => initialStep(param, state));
  const [seenParam, setSeenParam] = useState(param);
  if (param !== seenParam) {
    setSeenParam(param);
    if (param) setStep(param);
  }
  const shown = shownStep(step, state);
  const index = stepIndex(shown);

  const [business, setBusiness] = useState<BusinessForm>(() => businessFormOf(data));
  const [savedBusiness, setSavedBusiness] = useState(business);
  const [businessErrors, setBusinessErrors] = useState<BusinessErrors>({});
  const [lines, setLines] = useState<LinesForm>(() => linesFormOf(data));
  const [savedLines, setSavedLines] = useState(lines);
  const [linesProblem, setLinesProblem] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const [termsProblem, setTermsProblem] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const saveBusiness = useSaveBusiness();
  const saveLines = useSaveLines();
  const acceptTerms = useAcceptTerms();
  const submit = useSubmitOnboarding();
  const saving = saveBusiness.isPending || saveLines.isPending || acceptTerms.isPending || submit.isPending;
  const refresh = usePullToRefresh(refetch);

  const dirty = !locked && (!sameBusiness(business, savedBusiness) || !sameLines(lines, savedLines));
  useUnsavedGuard(dirty);

  const country = profile?.country ?? 'PK';
  const offered = offeredLines(country, data.flags, appFlags, [...(profile?.requestedVerticals ?? []), ...lines.selected]);
  const termsDone = stepDone(state, 'terms');
  const blocked = needsBusinessFirst(shown, data);

  const move = (target: WizardStep) => {
    setStep(target);
    setFormError(null);
  };
  /** Changes step; unsaved input on the current step is confirmed first. */
  const go = (target: WizardStep) => {
    if (target === shown) return;
    if (!dirty) return move(target);
    Alert.alert('Discard changes?', 'You have changes on this step that are not saved yet.', [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setBusiness(savedBusiness);
          setBusinessErrors({});
          setLines(savedLines);
          setLinesProblem(null);
          move(target);
        },
      },
    ]);
  };

  // Android Back walks the steps (like the browser's Back on the web wizard) before it leaves the screen.
  const walksBack = focused && !locked && index > 0;
  const onHardwareBack = useEffectEvent(() => go(prevStep(shown)));
  useEffect(() => {
    if (!walksBack) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onHardwareBack();
      return true;
    });
    return () => sub.remove();
  }, [walksBack]);

  const fail = (message: string) => {
    haptic('warning');
    showToast({ kind: 'error', message });
  };

  const onSaveBusiness = async () => {
    setFormError(null);
    const problems = validateBusiness(business);
    setBusinessErrors(problems);
    const first = firstProblem(problems);
    if (first) return fail(problems[first] ?? SAVE_FAILED);
    const snapshot = business;
    try {
      const patch = await saveBusiness.mutateAsync(businessPayload(snapshot));
      setSavedBusiness(snapshot);
      // A new country can drop lines that no longer apply (Stone and Services are Pakistan-only).
      if (patch.profile && patch.profile.country !== country) {
        const fresh = linesFormOf({ profile: patch.profile, answers: data.answers, flags: data.flags });
        setLines(fresh);
        setSavedLines(fresh);
      }
      haptic('success');
      move(nextStep('business'));
    } catch (e) {
      // Typed input stays as it is; the message goes next to its field when we can tell which.
      const message = errorMessage(e, SAVE_FAILED);
      const field = fieldForServerError(message);
      if (field) setBusinessErrors((cur) => ({ ...cur, [field]: message }));
      else setFormError(message);
      fail(message);
    }
  };

  const onSaveLines = async () => {
    setFormError(null);
    const problem = validateLines(lines);
    setLinesProblem(problem);
    if (problem) return fail(problem);
    const snapshot = lines;
    try {
      await saveLines.mutateAsync(linesPayload(snapshot));
      setSavedLines(snapshot);
      // Terms of a newly ticked line have to be accepted again.
      setAgree(false);
      haptic('success');
      move(nextStep('lines'));
    } catch (e) {
      const message = errorMessage(e, SAVE_FAILED);
      setLinesProblem(message);
      fail(message);
    }
  };

  const onAcceptTerms = async () => {
    if (termsDone) return move(nextStep('terms'));
    if (!agree) {
      setTermsProblem('Tick the box to accept the terms.');
      return fail('Tick the box to accept the terms.');
    }
    setTermsProblem(null);
    try {
      await acceptTerms.mutateAsync();
      haptic('success');
      move(nextStep('terms'));
    } catch (e) {
      const message = errorMessage(e, SAVE_FAILED);
      setTermsProblem(message);
      fail(message);
    }
  };

  const onSubmit = async () => {
    try {
      await submit.mutateAsync();
      haptic('success');
      showToast({ kind: 'success', message: 'Submitted — StoneMarket will review your application.' });
    } catch (e) {
      // The API's own words, e.g. "Finish these first: …".
      fail(errorMessage(e, 'Could not submit — please try again.'));
    }
  };

  const onCheck = () => {
    void refetch().then((result) => {
      if (isWaiting(result.data)) showToast({ kind: 'info', message: 'Still with our team — we will let you know.' });
    });
  };

  const save = shown === 'business' ? onSaveBusiness : shown === 'lines' ? onSaveLines : onAcceptTerms;
  const reviewMode = reviewModeOf(data);

  const footer = blocked ? null : shown === 'review' ? (
    reviewMode === 'checklist' ? (
      <Button label="Submit for review" icon="send-outline" loading={submit.isPending} disabled={!state.canSubmit || saving} onPress={() => void onSubmit()} />
    ) : null
  ) : locked ? (
    <Button label="Back to my application" variant="secondary" icon="chevron-back" onPress={() => move('review')} />
  ) : (
    <View style={s.footer}>
      {index > 0 ? <Button label="Back" variant="secondary" disabled={saving} onPress={() => go(prevStep(shown))} style={s.footerBack} /> : null}
      {shown === 'documents' || (shown === 'terms' && termsDone) ? (
        <Button label="Continue" iconRight="arrow-forward" onPress={() => go(nextStep(shown))} style={s.footerMain} />
      ) : (
        <Button label="Save and continue" iconRight="arrow-forward" loading={saving} disabled={saving} onPress={() => void save()} style={s.footerMain} />
      )}
    </View>
  );

  return (
    // Keyed by step: each step starts at the top of the page.
    <Screen
      key={shown}
      mode="form"
      header={
        <WizardHeader
          subtitle={locked ? undefined : `Step ${index + 1} of 5 · ${ONBOARDING_STEP_LABELS[shown]}`}
          onBack={walksBack ? () => go(prevStep(shown)) : locked && shown === 'documents' ? () => move('review') : undefined}
        />
      }
      footer={footer}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      contentStyle={s.content}
    >
      {!locked ? (
        <>
          <WizardProgress state={state} />
          {state.changes ? <ChangesBanner changes={state.changes} onGo={go} /> : null}
          <StepChips state={state} current={shown} onSelect={go} />
        </>
      ) : null}

      {!locked || shown === 'documents' ? (
        <View style={s.heading}>
          <Text variant="title" accessibilityRole="header">
            {ONBOARDING_STEP_LABELS[shown]}
          </Text>
          <Text color="muted">{STEP_INTRO[shown]}</Text>
        </View>
      ) : null}
      {formError ? <Banner tone="danger" message={formError} /> : null}

      {blocked ? (
        <EmptyState icon="business-outline" title="Fill in your business details first" message="The other steps open once your business details are saved." actionLabel="Go to business details" onAction={() => go('business')} />
      ) : shown === 'business' ? (
        <BusinessStep
          form={business}
          errors={businessErrors}
          disabled={saving}
          onChange={(patch) => {
            setBusiness((cur) => ({ ...cur, ...patch }));
            setBusinessErrors((cur) => {
              const next = { ...cur };
              for (const key of Object.keys(patch)) delete next[key === 'phoneKind' ? 'phone' : (key as keyof BusinessErrors)];
              return next;
            });
          }}
        />
      ) : shown === 'lines' ? (
        <LinesStep
          lines={offered}
          form={lines}
          problem={linesProblem}
          country={country}
          disabled={saving}
          onToggle={(line: Vertical) => {
            setLinesProblem(null);
            setLines((cur) => toggleLine(cur, line));
          }}
          onAnswer={(line, key, value) => {
            setLinesProblem(null);
            setLines((cur) => setAnswer(cur, line, key, value));
          }}
        />
      ) : shown === 'documents' ? (
        <DocumentsStep data={data} canUpload={canUploadDocs(profile)} locked={locked} />
      ) : shown === 'terms' ? (
        <TermsStep
          termsLines={state.termsLines}
          done={termsDone}
          acceptedAt={profile?.termsAcceptedAt ?? null}
          agree={agree}
          problem={termsProblem}
          disabled={saving}
          onAgree={(value) => {
            setAgree(value);
            if (value) setTermsProblem(null);
          }}
        />
      ) : (
        <ReviewStep data={data} checking={checking} onGo={(target) => (locked ? move(target) : go(target))} onCheck={onCheck} />
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.lg, paddingTop: t.spacing.sm },
  heading: { gap: t.spacing.xs },
  footer: { flexDirection: 'row', gap: t.spacing.md },
  footerBack: { minWidth: 96 },
  footerMain: { flex: 1 },
}));
