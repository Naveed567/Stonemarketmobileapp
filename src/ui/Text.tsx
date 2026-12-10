import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { MAX_FONT_SCALE, useTheme, type TextVariant, type ThemeColors } from '@/theme';

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  /** A theme colour name; defaults to ink (muted for captions). */
  color?: keyof ThemeColors;
  align?: 'left' | 'center' | 'right';
}

/**
 * The only text component screens use: Plus Jakarta Sans, the type scale and
 * a capped accessibility font scale. Headings announce themselves as headers.
 */
export function Text({ variant = 'body', color, align, style, ...rest }: TextProps) {
  const t = useTheme();
  const isHeading = variant === 'display' || variant === 'title' || variant === 'heading';
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      accessibilityRole={isHeading ? 'header' : rest.accessibilityRole}
      {...rest}
      style={[
        t.typography[variant],
        { color: t.colors[color ?? (variant === 'caption' || variant === 'overline' ? 'muted' : 'ink')] },
        align ? { textAlign: align } : null,
        style,
      ]}
    />
  );
}
