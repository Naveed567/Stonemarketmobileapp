import { View } from 'react-native';

import { makeStyles } from '@/theme';
import { Banner, OtpInput, ResendButton } from '@/ui';

import type { OtpSent } from '../types';

export interface OtpStepProps {
  code: string;
  onChangeCode: (code: string) => void;
  onComplete?: (code: string) => void;
  error?: string | null;
  sent: OtpSent | null;
  secondsLeft: number;
  onResend: () => void;
  resending?: boolean;
  disabled?: boolean;
}

/**
 * The code entry of every account flow: six boxes, the resend countdown and —
 * in development builds only, when a development API returned it — the code
 * itself with a "fill it in" shortcut.
 */
export function OtpStep({ code, onChangeCode, onComplete, error, sent, secondsLeft, onResend, resending, disabled }: OtpStepProps) {
  const s = useStyles();
  const devCode = __DEV__ ? sent?.devCode : undefined;
  return (
    <View style={s.root}>
      {devCode ? <Banner tone="warning" title="Development only" message={`Dev: code is ${devCode}`} actionLabel="Fill it in" onAction={() => onChangeCode(devCode)} /> : null}
      <OtpInput value={code} onChangeText={onChangeCode} onComplete={onComplete} error={error} autoFocus disabled={disabled} />
      <ResendButton secondsLeft={secondsLeft} loading={resending} onPress={onResend} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.md },
}));
