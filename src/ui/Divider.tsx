import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

export function Divider({ inset = 0, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ height: 1, backgroundColor: t.colors.line, marginLeft: inset }, style]} />;
}
