import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** One line under the title. */
  description?: string;
  children: ReactNode;
  /** Sticks under the content (actions). */
  footer?: ReactNode;
  /** Remove the default content padding (lists that go edge to edge). */
  flush?: boolean;
}

/**
 * Bottom sheet: dimmed backdrop (tap to close), rounded panel that slides up,
 * hardware-back closes it, content stays above the keyboard. Height follows
 * the content up to 88 % of the screen.
 */
export function Sheet({ visible, onClose, title, description, children, footer, flush = false }: SheetProps) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.root}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" style={s.backdrop} onPress={onClose} />
        <Animated.View entering={SlideInDown.duration(240)} accessibilityViewIsModal style={[s.panel, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={s.handle} />
          {title ? (
            <View style={s.header}>
              <View style={s.headerText}>
                <Text variant="heading">{title}</Text>
                {description ? <Text color="muted">{description}</Text> : null}
              </View>
              <IconButton icon="close" accessibilityLabel="Close" variant="tinted" color="ink" onPress={onClose} />
            </View>
          ) : null}
          <View style={[s.body, flush && s.flush]}>{children}</View>
          {footer ? <View style={s.footer}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.colors.overlay },
  panel: {
    maxHeight: '88%',
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radii.search,
    borderTopRightRadius: t.radii.search,
    ...t.shadows.raised,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.colors.lineStrong, marginTop: t.spacing.sm + 2 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.xl,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.sm,
  },
  headerText: { flex: 1, gap: 4, paddingTop: 8 },
  body: { paddingHorizontal: t.spacing.xl, paddingTop: t.spacing.sm, flexShrink: 1 },
  flush: { paddingHorizontal: 0 },
  footer: { paddingHorizontal: t.spacing.xl, paddingTop: t.spacing.md, gap: t.spacing.sm },
}));
