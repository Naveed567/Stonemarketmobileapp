import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { HIT_TARGET, brandScale, layout, lightColors, radii, shadows, spacing, type ThemeColors } from './tokens';
import { MAX_FONT_SCALE, fonts, typography } from './typography';

export interface Theme {
  name: 'light' | 'dark';
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  shadows: typeof shadows;
  typography: typeof typography;
  fonts: typeof fonts;
  layout: typeof layout;
}

export const lightTheme: Theme = {
  name: 'light',
  colors: lightColors,
  spacing,
  radii,
  shadows,
  typography,
  fonts,
  layout,
};

/**
 * The active theme. Light only today; a dark theme is one more `Theme` object
 * plus a switch here (system scheme or a setting) — every component already
 * reads its colours through `useTheme()` / `makeStyles()`, never from tokens.
 */
export const useTheme = (): Theme => lightTheme;

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * Theme-aware StyleSheet: `const useStyles = makeStyles((t) => ({ … }))`, then
 * `const s = useStyles()` inside the component. Built once per theme.
 */
export function makeStyles<T extends NamedStyles<T>>(factory: (theme: Theme) => T): () => T {
  const cache = new WeakMap<Theme, T>();
  return () => {
    const theme = useTheme();
    let styles = cache.get(theme);
    if (!styles) {
      styles = StyleSheet.create(factory(theme));
      cache.set(theme, styles);
    }
    return styles;
  };
}

export { HIT_TARGET, MAX_FONT_SCALE, brandScale, fonts, layout, radii, shadows, spacing, typography };
export type { ThemeColors };
export type { TextVariant } from './typography';
