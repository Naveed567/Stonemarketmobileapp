import { Image } from 'expo-image';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

export interface AvatarProps {
  /** Shown as initials when there is no image. */
  name?: string | null;
  uri?: string | null;
  size?: number;
}

const initials = (name: string): string => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  return `${words[0]!.charAt(0)}${words.length > 1 ? words[words.length - 1]!.charAt(0) : ''}`.toUpperCase();
};

export function Avatar({ name, uri, size = 48 }: AvatarProps) {
  const t = useTheme();
  const letters = initials(name ?? '');
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: t.colors.brandTint,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} contentFit="cover" transition={150} />
      ) : letters ? (
        <Text color="brand" maxFontSizeMultiplier={1} style={{ fontFamily: t.fonts.bold, fontSize: size * 0.36, lineHeight: size * 0.46 }}>
          {letters}
        </Text>
      ) : (
        <Icon name="person" size={size * 0.5} color="brand" />
      )}
    </View>
  );
}
