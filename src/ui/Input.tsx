import { forwardRef, useState, type ReactNode } from 'react';
import { TextInput, View, type StyleProp, type TextInputInstance, type TextInputProps, type ViewStyle } from 'react-native';

import { MAX_FONT_SCALE, makeStyles, useTheme } from '@/theme';

import { Field } from './Field';
import { Icon, type IconName } from './Icon';

export interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  hint?: string;
  error?: string | null;
  optional?: boolean;
  icon?: IconName;
  /** Rendered inside the field, on the right (show-password eye, clear button…). */
  right?: ReactNode;
  /** Rendered inside the field, on the left, before the text (country prefix…). */
  left?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}

/** Single-line (or `multiline`) text field with label, hint and error. */
export const Input = forwardRef<TextInputInstance, InputProps>(function Input(
  { label, hint, error, optional, icon, left, right, containerStyle, editable = true, multiline, onFocus, onBlur, ...rest },
  ref,
) {
  const t = useTheme();
  const s = useStyles();
  const [focused, setFocused] = useState(false);
  return (
    <Field label={label} hint={hint} error={error} optional={optional} style={containerStyle}>
      <View
        style={[
          s.box,
          multiline && s.boxMultiline,
          focused && s.boxFocused,
          !!error && s.boxError,
          !editable && s.boxDisabled,
        ]}
      >
        {icon ? <Icon name={icon} size={20} color="muted" /> : null}
        {left}
        <TextInput
          ref={ref}
          accessibilityLabel={label ?? rest.placeholder}
          accessibilityHint={error ?? hint}
          placeholderTextColor={t.colors.subtle}
          selectionColor={t.colors.brand}
          cursorColor={t.colors.brand}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          editable={editable}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[s.input, multiline && s.inputMultiline]}
          {...rest}
        />
        {right}
      </View>
    </Field>
  );
});

const useStyles = makeStyles((t) => ({
  box: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radii.md,
    borderWidth: 1,
    borderColor: t.colors.lineStrong,
    backgroundColor: t.colors.surface,
  },
  boxMultiline: { alignItems: 'flex-start', paddingVertical: t.spacing.md, minHeight: 112 },
  boxFocused: { borderColor: t.colors.brand, borderWidth: 1.5 },
  boxError: { borderColor: t.colors.danger },
  boxDisabled: { backgroundColor: t.colors.surfaceAlt },
  input: {
    flex: 1,
    paddingVertical: 0,
    color: t.colors.ink,
    fontFamily: t.fonts.medium,
    fontSize: 16,
    minHeight: 48,
  },
  inputMultiline: { minHeight: 88, lineHeight: 22 },
}));
