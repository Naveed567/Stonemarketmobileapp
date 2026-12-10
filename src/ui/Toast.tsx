import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '@/lib/haptics';
import { makeStyles } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { useToastStore, type ToastKind } from './toast-store';

const ICONS: Record<ToastKind, IconName> = {
  info: 'information-circle',
  success: 'checkmark-circle',
  error: 'alert-circle',
};

/**
 * Renders the current toast above the tab bar. Mounted once in the root
 * layout; show one with `showToast({ kind, message })` from `@/ui`.
 */
export function ToastHost({ bottomOffset = 76 }: { bottomOffset?: number }) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const toast = useToastStore((state) => state.toast);
  const hide = useToastStore((state) => state.hide);

  useEffect(() => {
    if (!toast) return;
    if (toast.kind === 'error') haptic('error');
    else if (toast.kind === 'success') haptic('success');
    const id = setTimeout(() => hide(toast.id), toast.durationMs);
    return () => clearTimeout(id);
  }, [toast, hide]);

  if (!toast) return null;
  return (
    <View pointerEvents="box-none" style={[s.host, { bottom: insets.bottom + bottomOffset }]}>
      <Animated.View
        key={toast.id}
        entering={FadeInDown.duration(200)}
        exiting={FadeOutDown.duration(160)}
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        style={s.toast}
      >
        <Icon name={ICONS[toast.kind]} size={20} color={toast.kind === 'error' ? 'dangerTint' : 'white'} />
        <Text variant="label" color="white" style={s.message}>
          {toast.message}
        </Text>
        {toast.actionLabel ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={toast.actionLabel}
            hitSlop={12}
            onPress={() => {
              toast.onAction?.();
              hide(toast.id);
            }}
          >
            <Text variant="label" color="brandTint" style={s.action}>
              {toast.actionLabel}
            </Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={12} onPress={() => hide(toast.id)}>
            <Icon name="close" size={18} color="white" />
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  host: { position: 'absolute', left: t.spacing.lg, right: t.spacing.lg, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: 52,
    maxWidth: 520,
    alignSelf: 'stretch',
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    borderRadius: t.radii.md,
    backgroundColor: t.colors.brandDark,
    ...t.shadows.raised,
  },
  message: { flex: 1 },
  action: { textDecorationLine: 'underline' },
}));
