import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useMobileConfig } from '@/config/hooks';
import { openExternal, whatsappUrl } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Banner, Button, Icon, Text, showToast, type IconName } from '@/ui';
import type { OnboardingStepState } from '@shared/seller-schema/onboarding';

import { attentionText, fillSteps, reviewModeOf, type WizardStep } from '../model';
import type { OnboardingData } from '../types';

const WAITING_STEPS = [
  'Our team checks your details and documents.',
  'You get a notification (and an SMS) as soon as your account is verified — or if we need anything changed. This screen updates by itself.',
  'Then add your first listing. Buyers reach you only through StoneMarket.',
];

function StatusHero({ icon, tone, title, children }: { icon: IconName; tone: 'warning' | 'danger'; title: string; children?: ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.hero}>
      <View style={[s.heroIcon, tone === 'danger' ? s.heroDanger : s.heroWarning]}>
        <Icon name={icon} size={30} color={tone} />
      </View>
      <Text variant="title" align="center" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

export interface ReviewStepProps {
  data: OnboardingData;
  checking: boolean;
  onGo: (step: WizardStep) => void;
  /** Re-reads the application ("Check status"). */
  onCheck: () => void;
}

/**
 * Step 5 — before sending: the fill-in steps with what is still missing (tap to
 * fix). After sending: "under review". Not approved: the team's reason and how
 * to reach StoneMarket.
 */
export function ReviewStep({ data, checking, onGo, onCheck }: ReviewStepProps) {
  const s = useStyles();
  const { config } = useMobileConfig();
  const { state, profile } = data;
  const mode = reviewModeOf(data);

  if (mode === 'rejected') {
    const whatsapp = config.whatsappNumber;
    return (
      <View style={s.root}>
        <StatusHero icon="close-circle-outline" tone="danger" title="Your application was not approved" />
        {profile?.rejectionReason ? <Banner tone="danger" title="Reason from our team" message={profile.rejectionReason} /> : null}
        <Text color="muted" align="center">
          This is usually easy to fix. Contact StoneMarket support and mention your registered phone number{data.user.phone ? ` ${data.user.phone}` : ''}.
        </Text>
        {whatsapp ? (
          <Button
            label="WhatsApp StoneMarket support"
            icon="logo-whatsapp"
            onPress={() =>
              void openExternal(whatsappUrl(whatsapp, 'Hello StoneMarket — my seller application was not approved. Can you help me fix it?')).then((ok) => {
                if (!ok) showToast({ kind: 'error', message: 'WhatsApp could not be opened on this phone.' });
              })
            }
          />
        ) : null}
        <Button label="View documents" variant="secondary" onPress={() => onGo('documents')} />
      </View>
    );
  }

  if (mode === 'waiting') {
    return (
      <View style={s.root}>
        <StatusHero icon="time-outline" tone="warning" title="Submitted — we usually review within 1 working day">
          <Text color="muted" align="center">
            We may call {profile?.phoneE164 ?? 'your number'} to confirm your business.
          </Text>
        </StatusHero>
        <View style={s.list}>
          {WAITING_STEPS.map((text, i) => (
            <View key={text} style={s.waitRow}>
              <View style={s.waitNo}>
                <Text variant="label" color="brand">
                  {i + 1}
                </Text>
              </View>
              <Text style={s.flex}>{text}</Text>
            </View>
          ))}
        </View>
        <Button label="Check status" icon="refresh" variant="secondary" loading={checking} onPress={onCheck} />
        <Button label="View documents" variant="ghost" onPress={() => onGo('documents')} />
      </View>
    );
  }

  const note = attentionText(state);
  return (
    <View style={s.root}>
      <View style={s.checklist}>
        {fillSteps(state).map((step: OnboardingStepState, i) => {
          const done = step.status === 'done';
          return (
            <Pressable
              key={step.key}
              accessibilityRole="button"
              accessibilityLabel={`${step.label}: ${done ? 'done. Edit' : `${step.missing.join(', ')}. Fix this`}`}
              onPress={() => onGo(step.key as WizardStep)}
              style={({ pressed }) => [s.checkRow, i > 0 && s.checkBorder, pressed && s.pressed]}
            >
              <View style={[s.checkDot, done ? s.checkDone : s.checkTodo]}>
                <Icon name={done ? 'checkmark' : 'alert'} size={14} color={done ? 'onBrand' : 'warning'} />
              </View>
              <View style={s.flex}>
                <Text variant="bodyStrong">{step.label}</Text>
                {step.missing.length ? (
                  <Text variant="caption" color="warning">
                    {step.missing.join(' · ')}
                  </Text>
                ) : null}
              </View>
              <Text variant="label" color={done ? 'muted' : 'brand'}>
                {done ? 'Edit' : 'Fix this'}
              </Text>
              <Icon name="chevron-forward" size={16} color={done ? 'muted' : 'brand'} />
            </Pressable>
          );
        })}
      </View>
      {note ? (
        <Text variant="caption" align="center">
          {note}
        </Text>
      ) : state.canSubmit ? (
        <Text variant="caption" align="center">
          Everything is in. Send it — StoneMarket usually reviews within 1 working day.
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.lg },
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: t.spacing.sm, paddingTop: t.spacing.md },
  heroIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: t.spacing.xs },
  heroWarning: { backgroundColor: t.colors.warningTint },
  heroDanger: { backgroundColor: t.colors.dangerTint },
  list: { gap: t.spacing.md },
  waitRow: { flexDirection: 'row', gap: t.spacing.md, alignItems: 'flex-start' },
  waitNo: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.brandTint },
  checklist: { borderRadius: t.radii.card, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface, overflow: 'hidden' },
  checkRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  checkBorder: { borderTopWidth: 1, borderTopColor: t.colors.line },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  checkDot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  checkDone: { backgroundColor: t.colors.brand },
  checkTodo: { backgroundColor: t.colors.warningTint },
}));
