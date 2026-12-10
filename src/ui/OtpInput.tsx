import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, TextInput, View, type TextInputInstance } from 'react-native';

import { makeStyles } from '@/theme';

import { Field } from './Field';
import { Text } from './Text';

export interface OtpInputProps {
  value: string;
  onChangeText: (code: string) => void;
  /** Called once when the last digit is entered. */
  onComplete?: (code: string) => void;
  length?: number;
  label?: string;
  error?: string | null;
  hint?: string;
  autoFocus?: boolean;
  disabled?: boolean;
}

/**
 * One-time code entry: six boxes drawn over ONE real text input, so paste and
 * SMS autofill work (iOS `oneTimeCode`, Android `sms-otp`).
 */
export function OtpInput({ value, onChangeText, onComplete, length = 6, label = 'Verification code', error, hint, autoFocus, disabled }: OtpInputProps) {
  const s = useStyles();
  const ref = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  const digits = value.slice(0, length).split('');

  return (
    <Field label={label} error={error} hint={hint}>
      <Pressable
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onPress={() => ref.current?.focus()}
        style={s.row}
      >
        {Array.from({ length }, (_, i) => {
          const active = focused && i === Math.min(digits.length, length - 1);
          return (
            <View key={i} style={[s.cell, active && s.cellActive, !!error && s.cellError, disabled && s.cellDisabled]}>
              <Text variant="title" maxFontSizeMultiplier={1.2}>
                {digits[i] ?? ''}
              </Text>
            </View>
          );
        })}
      </Pressable>
      <TextInput
        ref={ref}
        accessibilityLabel={`${label}, ${length} digits`}
        value={value}
        editable={!disabled}
        autoFocus={autoFocus}
        onChangeText={(text) => {
          const code = text.replace(/\D/g, '').slice(0, length);
          onChangeText(code);
          if (code.length === length && code !== value) onComplete?.(code);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
        maxLength={length}
        caretHidden
        style={s.hiddenInput}
      />
    </Field>
  );
}

/** Seconds left on a cooldown; `restart(n)` starts it again. */
export const useCountdown = (initialSeconds = 0): { secondsLeft: number; restart: (seconds: number) => void } => {
  const [until, setUntil] = useState(() => Date.now() + initialSeconds * 1000);
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [secondsLeft]);
  return {
    secondsLeft,
    restart: (seconds: number) => {
      setNow(Date.now());
      setUntil(Date.now() + seconds * 1000);
    },
  };
};

export interface ResendButtonProps {
  secondsLeft: number;
  onPress: () => void;
  loading?: boolean;
}

/** "Resend code in 0:42" → "Resend code". */
export function ResendButton({ secondsLeft, onPress, loading }: ResendButtonProps) {
  const s = useStyles();
  const waiting = secondsLeft > 0;
  const label = waiting ? `Resend code in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}` : 'Resend code';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: waiting || !!loading, busy: !!loading }}
      disabled={waiting || loading}
      onPress={onPress}
      hitSlop={8}
      style={s.resend}
    >
      <Text variant="label" color={waiting || loading ? 'subtle' : 'brand'}>
        {loading ? 'Sending…' : label}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', gap: t.spacing.sm },
  cell: {
    flex: 1,
    maxWidth: 56,
    height: 58,
    borderRadius: t.radii.md,
    borderWidth: 1,
    borderColor: t.colors.lineStrong,
    backgroundColor: t.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellActive: { borderColor: t.colors.brand, borderWidth: 2 },
  cellError: { borderColor: t.colors.danger },
  cellDisabled: { backgroundColor: t.colors.surfaceAlt },
  // Kept in the tree (focusable, receives autofill) but invisible.
  hiddenInput: { position: 'absolute', opacity: 0.01, height: 58, width: '100%', color: 'transparent' },
  resend: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
}));
