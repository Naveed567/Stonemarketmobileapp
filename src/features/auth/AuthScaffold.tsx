import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { IconButton, Screen, Text } from '@/ui';

const LOGO = require('@assets/images/logo-horizontal.png');

export interface AuthScaffoldProps {
  title: string;
  subtitle?: string;
  /** Small label above the title ("Seller account"). */
  eyebrow?: string;
  children: ReactNode;
  /** Links under the form ("New here? Create an account"). */
  footer?: ReactNode;
}

/** Shared frame of the auth screens: back button, logo, title, form, footer links. */
export function AuthScaffold({ title, subtitle, eyebrow, children, footer }: AuthScaffoldProps) {
  const s = useStyles();
  const router = useRouter();
  return (
    <Screen mode="form">
      <View style={s.topBar}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel="Back"
          variant="surface"
          onPress={() => (router.canGoBack() ? router.back() : router.replace(href(appRoutes.welcome)))}
        />
        <Image source={LOGO} style={s.logo} contentFit="contain" accessibilityLabel="StoneMarket" />
        <View style={s.topSpacer} />
      </View>
      <View style={s.heading}>
        {eyebrow ? <Text variant="overline" color="brand">{eyebrow}</Text> : null}
        <Text variant="display">{title}</Text>
        {subtitle ? <Text color="muted">{subtitle}</Text> : null}
      </View>
      <View style={s.form}>{children}</View>
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: t.spacing.sm },
  logo: { width: 150, height: 36 },
  topSpacer: { width: 44 },
  heading: { marginTop: t.spacing.xxxl, gap: t.spacing.sm },
  form: { marginTop: t.spacing.xxl, gap: t.spacing.lg },
  footer: { marginTop: t.spacing.xxl, gap: t.spacing.sm, alignItems: 'center' },
}));
