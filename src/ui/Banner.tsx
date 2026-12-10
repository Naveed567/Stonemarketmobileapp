import { useNetInfo } from '@react-native-community/netinfo';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme, type ThemeColors } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type BannerTone = 'info' | 'success' | 'warning' | 'danger';

const TONES: Record<BannerTone, { bg: keyof ThemeColors; fg: keyof ThemeColors; icon: IconName }> = {
  info: { bg: 'infoTint', fg: 'info', icon: 'information-circle-outline' },
  success: { bg: 'successTint', fg: 'success', icon: 'checkmark-circle-outline' },
  warning: { bg: 'warningTint', fg: 'warning', icon: 'alert-circle-outline' },
  danger: { bg: 'dangerTint', fg: 'danger', icon: 'close-circle-outline' },
};

export interface BannerProps {
  tone?: BannerTone;
  title?: string;
  message: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** An inline notice inside a page (change request, verification status, form-level error). */
export function Banner({ tone = 'info', title, message, icon, actionLabel, onAction, style }: BannerProps) {
  const t = useTheme();
  const s = useStyles();
  const { bg, fg, icon: defaultIcon } = TONES[tone];
  return (
    <View style={[s.banner, { backgroundColor: t.colors[bg] }, style]} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <Icon name={icon ?? defaultIcon} size={20} color={fg} />
      <View style={s.texts}>
        {title ? <Text variant="bodyStrong">{title}</Text> : null}
        <Text variant="body" style={s.message}>
          {message}
        </Text>
        {actionLabel && onAction ? (
          <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onAction} hitSlop={10} style={s.action}>
            <Text variant="label" color={fg}>
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** A slim strip pinned under the status bar while the phone has no connection. Rendered once, by the root layout. */
export function OfflineBanner() {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const net = useNetInfo();
  const offline = net.isConnected === false || net.isInternetReachable === false;
  if (!offline) return null;
  return (
    <View style={[s.offline, { paddingTop: insets.top + 6 }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icon name="cloud-offline-outline" size={16} color="white" />
      <Text variant="caption" color="white">
        You are offline. Showing what was loaded earlier.
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  banner: { flexDirection: 'row', gap: t.spacing.md, padding: t.spacing.lg - 2, borderRadius: t.radii.md },
  texts: { flex: 1, gap: 2 },
  message: { fontSize: 14, lineHeight: 20 },
  action: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' },
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    paddingBottom: 6,
    paddingHorizontal: t.spacing.lg,
    backgroundColor: t.colors.brandDark,
  },
}));
