import type { StyleProp, TextStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './Text';

export interface PriceTextProps {
  /**
   * The finished price string from the shared helpers (`formatListingPrice`,
   * `formatSupplyPrice`, `formatBlockPrice` …). Never build a price here, and
   * never convert currencies.
   */
  children: string;
  size?: 'sm' | 'md' | 'lg';
  /** "Price on request" reads quieter than a number. */
  onRequest?: boolean;
  numberOfLines?: number;
  style?: StyleProp<TextStyle>;
}

const SIZES = { sm: { fontSize: 14, lineHeight: 20 }, md: { fontSize: 16, lineHeight: 22 }, lg: { fontSize: 22, lineHeight: 28 } } as const;

export function PriceText({ children, size = 'md', onRequest = false, numberOfLines = 1, style }: PriceTextProps) {
  const t = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      color={onRequest ? 'muted' : 'brand'}
      style={[{ fontFamily: onRequest ? t.fonts.semibold : t.fonts.bold, letterSpacing: -0.2 }, SIZES[size], style]}
    >
      {children}
    </Text>
  );
}
