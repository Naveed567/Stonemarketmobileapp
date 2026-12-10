import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { makeStyles, type ThemeColors } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface ListItemProps {
  title: string;
  subtitle?: string | null;
  icon?: IconName;
  /** Short value on the right ("1.0.0", "Lahore"). */
  value?: string | null;
  /** Custom right-hand content (badge, switch). Replaces `value` and the chevron. */
  right?: ReactNode;
  onPress?: () => void;
  /** `external` shows an "opens outside the app" arrow. */
  trailing?: 'chevron' | 'external' | 'none';
  tone?: 'default' | 'danger';
  disabled?: boolean;
}

/** A settings-style row, at least 56 pt tall. */
export function ListItem({ title, subtitle, icon, value, right, onPress, trailing, tone = 'default', disabled }: ListItemProps) {
  const s = useStyles();
  const color: keyof ThemeColors = tone === 'danger' ? 'danger' : 'ink';
  const tail = trailing ?? (onPress ? 'chevron' : 'none');
  const content = (
    <>
      {icon ? (
        <View style={[s.iconWrap, tone === 'danger' && s.iconWrapDanger]}>
          <Icon name={icon} size={20} color={tone === 'danger' ? 'danger' : 'brand'} />
        </View>
      ) : null}
      <View style={s.texts}>
        <Text variant="bodyStrong" color={color} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ??
        (value ? (
          <Text variant="label" color="muted" numberOfLines={1} style={s.value}>
            {value}
          </Text>
        ) : null)}
      {!right && tail !== 'none' ? <Icon name={tail === 'external' ? 'open-outline' : 'chevron-forward'} size={18} color="subtle" /> : null}
    </>
  );
  if (!onPress) return <View style={s.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole={tail === 'external' ? 'link' : 'button'}
      accessibilityLabel={[title, value, subtitle].filter(Boolean).join(', ')}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && s.pressed, disabled && s.disabled]}
    >
      {content}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.sm + 2,
  },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  disabled: { opacity: 0.5 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.brandTint,
  },
  iconWrapDanger: { backgroundColor: t.colors.dangerTint },
  texts: { flex: 1, gap: 2 },
  value: { maxWidth: '45%' },
}));
