import { Pressable } from 'react-native';

import { Text } from '@/ui';

export interface TextLinkProps {
  /** Plain text before the link ("New to StoneMarket?"). */
  lead?: string;
  label: string;
  onPress: () => void;
}

/** One line of text ending in a tappable link, with a 44-pt touch target. */
export function TextLink({ lead, label, onPress }: TextLinkProps) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={lead ? `${lead} ${label}` : label}
      onPress={onPress}
      hitSlop={6}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}
    >
      <Text color="muted" align="center">
        {lead ? `${lead} ` : ''}
        <Text variant="bodyStrong" color="brand">
          {label}
        </Text>
      </Text>
    </Pressable>
  );
}
