import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { ONBOARDING_STEPS, ONBOARDING_STEP_LABELS, type OnboardingStepKey } from '@shared/seller-schema/onboarding';

import { openWeb, resetTo, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { sellerStageOf, useMe } from '@/session';
import { useOnboardingState } from '../api';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Banner, Button, Card, Icon, IconButton, Screen, Text, usePullToRefresh } from '@/ui';

const STEP_HELP: Record<OnboardingStepKey, string> = {
  account: 'Your name, phone number and password.',
  business: 'Business name, contact person, city and market.',
  lines: 'Stone, furniture, machinery — tick what you sell.',
  documents: 'CNIC or NTN (business registration outside Pakistan).',
  terms: 'Read and accept the StoneMarket Seller Terms.',
  review: 'Check everything and submit for verification.',
  first_listing: 'Add your first listing with photos and video.',
};

/**
 * "Complete your seller profile" — where a new seller lands after sign-up.
 * M1: shows the seller's REAL progress (`GET /api/onboarding` — steps, percent,
 * submitted, change request) read-only, and sends the seller to the web wizard
 * to fill the steps in. M3 builds the wizard itself in the app.
 */
export function SellerOnboardingScreen() {
  const s = useStyles();
  const router = useRouter();
  const { user } = useMe('seller');
  const stage = sellerStageOf(user);
  const onboarding = useOnboardingState();
  const state = onboarding.data;
  const refresh = usePullToRefresh(onboarding.refetch);
  const submitted = state?.submitted ?? false;
  const changes = state?.changes ?? null;

  return (
    <Screen
      header={
        <View style={s.bar}>
          <IconButton
            icon="chevron-back"
            accessibilityLabel="Back to the dashboard"
            variant="surface"
            onPress={() => (router.canGoBack() ? router.back() : resetTo(router, appRoutes.sellerHome))}
          />
        </View>
      }
      contentStyle={s.content}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      footer={<Button label="Go to the dashboard" variant="ghost" onPress={() => resetTo(router, appRoutes.sellerHome)} />}
    >
      <View style={s.heading}>
        <Text variant="overline" color="brand">
          Seller account
        </Text>
        <Text variant="display">{stage === 'verified' ? 'Your seller profile' : 'Complete your seller profile'}</Text>
        <Text color="muted">
          {stage === 'verified'
            ? 'You are verified. You can update your details from the seller dashboard on the web.'
            : 'A few steps and StoneMarket can verify you. We usually review within 1 working day, and listing is free.'}
        </Text>
      </View>

      {changes ? <Banner tone="warning" title="StoneMarket asked for changes" message={changes.message || 'Open your application to see what to fix.'} /> : null}
      {stage === 'pending' && submitted && !changes ? (
        <Banner tone="info" title="Submitted" message="Your application is with StoneMarket. We usually review within 1 working day." />
      ) : null}
      {stage === 'rejected' ? <Banner tone="danger" title="Not approved" message={user?.sellerProfile?.rejectionReason || 'Contact StoneMarket support to find out more.'} /> : null}
      {state && stage !== 'verified' ? (
        <View style={s.progress} accessible accessibilityRole="progressbar" accessibilityLabel={`Profile ${state.percent} percent complete`}>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${Math.max(4, Math.min(100, state.percent))}%` }]} />
          </View>
          <Text variant="label" color="brand">
            {state.percent}%
          </Text>
        </View>
      ) : null}

      <Card padded={false}>
        {ONBOARDING_STEPS.map((key, i) => {
          // The API's computed status; before it answers only "Account" is known to be done.
          const step = state?.steps.find((x) => x.key === key);
          const done = step ? step.status === 'done' : key === 'account';
          const current = step?.status === 'current';
          return (
            <View key={key} style={[s.step, i > 0 && s.stepBorder]} accessible accessibilityLabel={`Step ${i + 1}: ${ONBOARDING_STEP_LABELS[key]}${done ? ', done' : current ? ', next' : ''}. ${STEP_HELP[key]}`}>
              <View style={[s.stepIndex, done && s.stepIndexDone]}>
                {done ? <Icon name="checkmark" size={16} color="onBrand" /> : <Text variant="label" color="muted">{i + 1}</Text>}
              </View>
              <View style={s.stepText}>
                <Text variant="bodyStrong">{ONBOARDING_STEP_LABELS[key]}</Text>
                <Text variant="caption">{!done && step?.missing.length ? `Still needed: ${step.missing.join(', ')}` : STEP_HELP[key]}</Text>
              </View>
              {current ? <Icon name="ellipse" size={10} color="brand" /> : null}
            </View>
          );
        })}
      </Card>

      <Banner
        tone="info"
        icon="phone-portrait-outline"
        title="The wizard is coming to the app"
        message="For now, complete these steps in your browser with the same phone number and password. Your progress is saved to your account."
      />
      <Button label="Continue in the browser" iconRight="open-outline" onPress={() => void openWeb(webUrl('seller', '/onboarding'))} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  bar: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm },
  content: { gap: t.spacing.lg, paddingTop: t.spacing.lg },
  heading: { gap: t.spacing.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  stepBorder: { borderTopWidth: 1, borderTopColor: t.colors.line },
  stepIndex: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surfaceAlt,
  },
  stepIndexDone: { backgroundColor: t.colors.brand },
  stepText: { flex: 1, gap: 2 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  progressTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: t.colors.surfaceAlt, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4, backgroundColor: t.colors.brand },
}));
