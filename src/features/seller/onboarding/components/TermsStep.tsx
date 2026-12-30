import { View } from 'react-native';

import { makeStyles } from '@/theme';
import { Banner, Text } from '@/ui';
import type { TermsLine } from '@shared/seller-schema';

import { CheckRow, Section, formatDate } from '../../kit';
import { termsAcceptLabel, termsBlocks } from '../model';

export interface TermsStepProps {
  /** Declared lines that have their own terms (`state.termsLines`). */
  termsLines: readonly TermsLine[];
  /** The API counts the terms step as done (current versions accepted). */
  done: boolean;
  acceptedAt: string | null;
  agree: boolean;
  problem: string | null;
  disabled?: boolean;
  onAgree: (agree: boolean) => void;
}

/**
 * Step 4 — the Seller Terms plus the terms of each declared line (texts and
 * versions from `@shared/seller-schema`). One tick accepts them all
 * (`POST /api/onboarding/terms { accept: true }`).
 */
export function TermsStep({ termsLines, done, acceptedAt, agree, problem, disabled, onAgree }: TermsStepProps) {
  const s = useStyles();
  return (
    <View style={s.root}>
      {termsBlocks(termsLines).map((block) => (
        <Section key={block.key} title={block.title} hint={`Version ${block.version}`}>
          {block.points.map((point, i) => (
            <View key={point} style={s.point}>
              <Text variant="bodyStrong" color="brand" style={s.pointNo}>
                {i + 1}.
              </Text>
              <Text style={s.pointText}>{point}</Text>
            </View>
          ))}
        </Section>
      ))}
      {done ? (
        <Banner tone="success" message={`Accepted${acceptedAt ? ` on ${formatDate(acceptedAt)}` : ''}.`} />
      ) : (
        <CheckRow label={termsAcceptLabel(termsLines)} checked={agree} onChange={onAgree} disabled={disabled} error={problem} />
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.xl },
  point: { flexDirection: 'row', gap: t.spacing.sm },
  pointNo: { width: 22 },
  pointText: { flex: 1 },
}));
