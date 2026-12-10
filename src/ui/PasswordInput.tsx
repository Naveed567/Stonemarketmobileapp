import { forwardRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { IconButton } from './IconButton';
import { Input, type InputProps } from './Input';

export interface PasswordInputProps extends Omit<InputProps, 'secureTextEntry' | 'right'> {
  /** `new` asks the password manager to suggest / save; `current` to fill. */
  mode?: 'current' | 'new';
}

/** Password field with a show / hide toggle and the right autofill hints. */
export const PasswordInput = forwardRef<TextInputInstance, PasswordInputProps>(function PasswordInput({ mode = 'current', label = 'Password', ...rest }, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      ref={ref}
      label={label}
      icon="lock-closed-outline"
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={mode === 'new' ? 'new-password' : 'current-password'}
      textContentType={mode === 'new' ? 'newPassword' : 'password'}
      right={
        <IconButton
          icon={visible ? 'eye-off-outline' : 'eye-outline'}
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          color="muted"
          onPress={() => setVisible((v) => !v)}
          style={{ marginRight: -10 }}
        />
      }
      {...rest}
    />
  );
});
