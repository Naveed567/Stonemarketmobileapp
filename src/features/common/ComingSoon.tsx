import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { href, openWeb } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import type { Role } from '@/session';
import { makeStyles } from '@/theme';
import { Button, Card, EmptyState, Icon, Text, type IconName } from '@/ui';

export interface ComingSoonProps {
  icon: IconName;
  title: string;
  message: string;
  /** What this tab will do — one short line each. */
  points: readonly string[];
  /** The same feature on the web, usable today. */
  webUrl?: string;
  webLabel?: string;
}

/** A tab whose feature arrives in a later release: says what is coming and where to do it today. */
export function ComingSoon({ icon, title, message, points, webUrl, webLabel }: ComingSoonProps) {
  const s = useStyles();
  return (
    <View style={s.root}>
      <EmptyState icon={icon} title={title} message={message} style={s.state} />
      <Card style={s.card}>
        <Text variant="overline" color="brand">
          Coming to the app
        </Text>
        {points.map((point) => (
          <View key={point} style={s.point}>
            <Icon name="checkmark-circle" size={18} color="brand" />
            <Text style={s.pointText}>{point}</Text>
          </View>
        ))}
      </Card>
      {webUrl ? <Button label={webLabel ?? 'Open on the website'} variant="secondary" iconRight="open-outline" onPress={() => void openWeb(webUrl)} /> : null}
    </View>
  );
}

export interface SignInPromptProps {
  role: Role;
  icon: IconName;
  title: string;
  message: string;
}

/** Shown on a tab that needs an account while the visitor is browsing as a guest. */
export function SignInPrompt({ role, icon, title, message }: SignInPromptProps) {
  const router = useRouter();
  return (
    <EmptyState
      icon={icon}
      title={title}
      message={message}
      actionLabel="Sign in"
      onAction={() => router.push(href(appRoutes.signIn(role)))}
      secondaryLabel="Create an account"
      onSecondary={() => router.push(href(appRoutes.signUp(role)))}
    />
  );
}

const useStyles = makeStyles((t) => ({
  root: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.lg },
  state: { paddingBottom: t.spacing.md },
  card: { gap: t.spacing.md },
  point: { flexDirection: 'row', gap: t.spacing.sm, alignItems: 'flex-start' },
  pointText: { flex: 1 },
}));
