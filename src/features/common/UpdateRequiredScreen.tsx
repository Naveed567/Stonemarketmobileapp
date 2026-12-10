import { Image } from 'expo-image';
import { View } from 'react-native';

import { env } from '@/config/env';
import { useMobileConfig } from '@/config/hooks';
import { openExternal } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Button, Screen, Text } from '@/ui';

const MARK = require('@assets/images/logo-mark.png');

/** Store page of this app; the remote config can override it per platform. */
const defaultStoreUrl = (): string =>
  env.platform === 'android'
    ? `https://play.google.com/store/apps/details?id=${env.applicationId}`
    : 'https://apps.apple.com/';

/**
 * Force-update gate: shown INSTEAD of the app when the installed version is
 * older than `minVersion` from `GET /api/mobile/config`.
 */
export function UpdateRequiredScreen() {
  const s = useStyles();
  const { config } = useMobileConfig();
  const storeUrl = config.storeUrls[env.platform] ?? defaultStoreUrl();
  return (
    <Screen mode="fixed" padded contentStyle={s.content}>
      <Image source={MARK} style={s.mark} contentFit="contain" accessibilityLabel="StoneMarket" />
      <Text variant="display" align="center">
        Update StoneMarket
      </Text>
      <Text color="muted" align="center" style={s.message}>
        This version of the app is no longer supported. Update to keep browsing, sending inquiries and managing your listings.
      </Text>
      <View style={s.actions}>
        <Button label="Update now" icon="download-outline" onPress={() => void openExternal(storeUrl)} />
        <Text variant="caption" align="center">
          Installed version {env.appVersion}
        </Text>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { alignItems: 'center', justifyContent: 'center', gap: t.spacing.md },
  mark: { width: 88, height: 88, marginBottom: t.spacing.md },
  message: { maxWidth: 320 },
  actions: { alignSelf: 'stretch', marginTop: t.spacing.xl, gap: t.spacing.md },
}));
