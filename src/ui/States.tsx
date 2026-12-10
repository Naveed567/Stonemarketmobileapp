import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { ApiError, errorMessage } from '@/api/errors';
import { makeStyles } from '@/theme';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface EmptyStateProps {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** Extra content under the actions. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** "Nothing here yet" — also the frame for sign-in prompts and coming-soon tabs. */
export function EmptyState({ icon = 'file-tray-outline', title, message, actionLabel, onAction, secondaryLabel, onSecondary, children, style }: EmptyStateProps) {
  const s = useStyles();
  return (
    <View style={[s.root, style]}>
      <View style={s.iconWrap}>
        <Icon name={icon} size={30} color="brand" />
      </View>
      <Text variant="heading" align="center">
        {title}
      </Text>
      {message ? (
        <Text color="muted" align="center" style={s.message}>
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} fullWidth={false} style={s.action} /> : null}
      {secondaryLabel && onSecondary ? <Button label={secondaryLabel} variant="ghost" size="sm" onPress={onSecondary} style={s.center} /> : null}
      {children}
    </View>
  );
}

export interface ErrorStateProps {
  /** Whatever was thrown — an ApiError gives its own message and the offline icon. */
  error?: unknown;
  title?: string;
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A failed load, with a way out. */
export function ErrorState({ error, title, message, onRetry, retrying, style }: ErrorStateProps) {
  const s = useStyles();
  const offline = error instanceof ApiError && error.isOffline;
  return (
    <View style={[s.root, style]} accessibilityRole="alert">
      <View style={[s.iconWrap, s.iconWrapWarn]}>
        <Icon name={offline ? 'cloud-offline-outline' : 'alert-circle-outline'} size={30} color="warning" />
      </View>
      <Text variant="heading" align="center">
        {title ?? (offline ? 'You are offline' : 'That did not load')}
      </Text>
      <Text color="muted" align="center" style={s.message}>
        {message ?? errorMessage(error)}
      </Text>
      {onRetry ? <Button label="Try again" icon="refresh" variant="secondary" onPress={onRetry} loading={retrying} fullWidth={false} style={s.action} /> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { alignItems: 'center', paddingHorizontal: t.spacing.xxl, paddingVertical: t.spacing.xxxl, gap: t.spacing.sm },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.brandTint,
    marginBottom: t.spacing.sm,
  },
  iconWrapWarn: { backgroundColor: t.colors.warningTint },
  message: { maxWidth: 320 },
  action: { marginTop: t.spacing.md, alignSelf: 'center', minWidth: 180 },
  center: { alignSelf: 'center' },
}));
