import type { ReactElement, ReactNode } from 'react';
import { ScrollView, View, type RefreshControlProps, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { makeStyles, useTheme, type ThemeColors } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /**
   * - `scroll` (default): a scrolling page.
   * - `form`: scrolling + keeps the focused input above the keyboard.
   * - `fixed`: no scroll view — for screens whose body is a list (FlashList) that scrolls itself.
   */
  mode?: 'scroll' | 'form' | 'fixed';
  /** Horizontal page padding (default on for scroll / form). */
  padded?: boolean;
  /** Safe-area edges to respect. Tab screens pass ['top'] — the tab bar covers the bottom. */
  edges?: readonly Edge[];
  background?: keyof ThemeColors;
  /** Stays above the scrolling content (custom header). */
  header?: ReactNode;
  /** Sticks to the bottom (primary action bar). */
  footer?: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
  contentStyle?: StyleProp<ViewStyle>;
}

/** Page frame: safe areas, cream background, keyboard-aware scrolling, optional sticky header / footer. */
export function Screen({
  children,
  mode = 'scroll',
  padded = mode !== 'fixed',
  edges = ['top', 'bottom'],
  background = 'page',
  header,
  footer,
  refreshControl,
  contentStyle,
}: ScreenProps) {
  const t = useTheme();
  const s = useStyles();
  const content = [s.content, padded && s.padded, contentStyle];
  return (
    <SafeAreaView edges={edges} style={[s.root, { backgroundColor: t.colors[background] }]}>
      {header}
      {mode === 'fixed' ? (
        <View style={[s.fill, padded && s.padded, contentStyle]}>{children}</View>
      ) : mode === 'form' ? (
        <KeyboardAwareScrollView
          bottomOffset={24}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
          contentContainerStyle={content}
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
          contentContainerStyle={content}
        >
          {children}
        </ScrollView>
      )}
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1 },
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: t.spacing.xxl },
  padded: { paddingHorizontal: t.layout.screenPadding },
  footer: {
    paddingHorizontal: t.layout.screenPadding,
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.md,
    borderTopWidth: 1,
    borderTopColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
}));
