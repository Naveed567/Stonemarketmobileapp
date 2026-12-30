import { View } from 'react-native';

import { makeStyles } from '@/theme';
import { Chip, Icon, Text } from '@/ui';
import { ONBOARDING_STEP_LABELS, type OnboardingChanges } from '@shared/seller-schema/onboarding';

import { isWizardStep, type WizardStep } from '../model';

export interface ChangesBannerProps {
  changes: OnboardingChanges;
  onGo: (step: WizardStep) => void;
}

/** "StoneMarket asked for a few changes" — the team's message and one button per step to fix. */
export function ChangesBanner({ changes, onGo }: ChangesBannerProps) {
  const s = useStyles();
  const items = changes.items.filter((i) => isWizardStep(i));
  return (
    <View style={s.root} accessibilityRole="alert">
      <View style={s.head}>
        <Icon name="alert-circle-outline" size={20} color="warning" />
        <Text variant="bodyStrong" color="warning" style={s.flex}>
          StoneMarket asked for a few changes
        </Text>
      </View>
      {changes.message ? <Text>{changes.message}</Text> : null}
      {items.length ? (
        <View style={s.items}>
          {items.map((i) => (
            <Chip key={i} label={`Update ${ONBOARDING_STEP_LABELS[i].toLowerCase()}`} icon="arrow-forward" onPress={() => onGo(i)} />
          ))}
        </View>
      ) : null}
      <Text variant="caption">Then submit again from the Review step.</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.sm, padding: t.spacing.lg, borderRadius: t.radii.md, backgroundColor: t.colors.warningTint },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  flex: { flex: 1 },
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
}));
