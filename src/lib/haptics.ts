import * as Haptics from 'expo-haptics';

export type HapticKind = 'light' | 'medium' | 'selection' | 'success' | 'warning' | 'error';

/** Fire-and-forget haptic feedback; silently does nothing where unsupported. */
export const haptic = (kind: HapticKind = 'light'): void => {
  try {
    if (kind === 'selection') void Haptics.selectionAsync().catch(() => undefined);
    else if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    else if (kind === 'warning') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
    else if (kind === 'error') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    else
      void Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(
        () => undefined,
      );
  } catch {
    // haptics are a nicety
  }
};
