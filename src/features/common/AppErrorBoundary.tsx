import { Component, type ErrorInfo, type ReactNode } from 'react';
import { View } from 'react-native';

import { reportError } from '@/lib/logger';
import { lightTheme } from '@/theme';
import { Button, Text } from '@/ui';

interface Props {
  children: ReactNode;
}
interface State {
  error: Error | null;
}

/**
 * Last line of defence: a render error anywhere below shows a calm "try
 * again" screen instead of a white screen, and is reported once.
 * (expo-router's per-route `ErrorBoundary` export in the root layout covers
 * route errors; this one also covers the providers.)
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportError(error, { componentStack: info.componentStack ?? undefined });
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return <CrashScreen onRetry={() => this.setState({ error: null })} detail={__DEV__ ? this.state.error.message : undefined} />;
  }
}

/** Also used as the root layout's route-level error screen. */
export function CrashScreen({ onRetry, detail }: { onRetry: () => void; detail?: string }) {
  const t = lightTheme;
  return (
    <View
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: t.spacing.xxl, gap: t.spacing.md, backgroundColor: t.colors.page }}
      accessibilityRole="alert"
    >
      <Text variant="title" align="center">
        Something went wrong
      </Text>
      <Text color="muted" align="center">
        The app hit a problem. Try again — if it keeps happening, close and reopen StoneMarket.
      </Text>
      {detail ? (
        <Text variant="caption" align="center">
          {detail}
        </Text>
      ) : null}
      <Button label="Try again" onPress={onRetry} fullWidth={false} style={{ alignSelf: 'center', minWidth: 180, marginTop: t.spacing.md }} />
    </View>
  );
}
