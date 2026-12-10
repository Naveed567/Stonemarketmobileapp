import { forwardRef, useState } from 'react';
import { Pressable, type TextInputInstance } from 'react-native';

import type { PhoneKind } from '@/lib/phone';
import { makeStyles } from '@/theme';

import { Icon } from './Icon';
import { Input, type InputProps } from './Input';
import { PickerSheet } from './Select';
import { Text } from './Text';

export interface PhoneInputProps extends Omit<InputProps, 'left' | 'keyboardType' | 'value' | 'onChangeText'> {
  value: string;
  onChangeText: (value: string) => void;
  /** Pakistan ("03…", the default) or an international number typed with its country code. */
  kind: PhoneKind;
  onKindChange: (kind: PhoneKind) => void;
}

const KIND_OPTIONS = [
  { value: 'pk', label: 'Pakistan (+92)', description: 'Type the number as 0300 1234567' },
  { value: 'intl', label: 'Another country', description: 'Type the number with its country code, like +971 50 123 4567' },
] as const;

/**
 * Phone field. Pakistan is the default (numbers are typed the local way,
 * "03…"); the prefix opens a picker to switch to an international number.
 * Validate / convert with `phoneProblem` and `toApiPhone` from `@/lib/phone`.
 */
export const PhoneInput = forwardRef<TextInputInstance, PhoneInputProps>(function PhoneInput(
  { value, onChangeText, kind, onKindChange, label = 'Phone number', ...rest },
  ref,
) {
  const s = useStyles();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Input
        ref={ref}
        label={label}
        value={value}
        onChangeText={(text) => onChangeText(text.replace(kind === 'pk' ? /[^\d\s-]/g : /[^\d\s+-]/g, ''))}
        keyboardType="phone-pad"
        inputMode="tel"
        autoComplete="tel"
        textContentType="telephoneNumber"
        placeholder={kind === 'pk' ? '0300 1234567' : '+971 50 123 4567'}
        maxLength={kind === 'pk' ? 13 : 20}
        left={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Country: ${kind === 'pk' ? 'Pakistan' : 'another country'}. Change`}
            hitSlop={10}
            onPress={() => setOpen(true)}
            style={({ pressed }) => [s.prefix, pressed && s.pressed]}
          >
            <Text variant="bodyStrong">{kind === 'pk' ? 'PK' : 'Intl'}</Text>
            <Icon name="chevron-down" size={14} color="muted" />
          </Pressable>
        }
        {...rest}
      />
      <PickerSheet
        visible={open}
        title="Where is this number from?"
        options={KIND_OPTIONS}
        value={kind}
        searchable={false}
        onClose={() => setOpen(false)}
        onChange={(next) => {
          setOpen(false);
          if (next !== kind) {
            onKindChange(next);
            onChangeText('');
          }
        }}
      />
    </>
  );
});

const useStyles = makeStyles((t) => ({
  prefix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    paddingRight: t.spacing.md,
    marginRight: t.spacing.xs,
    borderRightWidth: 1,
    borderRightColor: t.colors.line,
  },
  pressed: { opacity: 0.6 },
}));
