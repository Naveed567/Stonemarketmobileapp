import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { formatStamp } from '@/features/buyer/kit/dates';
import { makeStyles } from '@/theme';
import { Icon, Text, type IconName } from '@/ui';

import type { AppNotification } from '../types';

const GROUP_ICONS: Record<string, IconName> = {
  Leads: 'chatbubbles-outline',
  Listings: 'pricetag-outline',
  Sellers: 'storefront-outline',
  Orders: 'cube-outline',
  Reviews: 'star-outline',
  Services: 'construct-outline',
  Account: 'shield-checkmark-outline',
  System: 'information-circle-outline',
};

export interface NotificationRowProps {
  notification: AppNotification;
  onPress: (notification: AppNotification) => void;
}

/** One inbox row: unread = bold title + dot. The whole row is the button. */
export const NotificationRow = memo(function NotificationRow({ notification, onPress }: NotificationRowProps) {
  const s = useStyles();
  const unread = !notification.readAt;
  const stamp = formatStamp(notification.createdAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'Unread. ' : ''}${notification.title}. ${notification.body} ${stamp}`}
      onPress={() => onPress(notification)}
      style={({ pressed }) => [s.row, unread && s.unread, pressed && s.pressed]}
    >
      <View style={[s.icon, unread && s.iconUnread]}>
        <Icon name={GROUP_ICONS[notification.group] ?? 'notifications-outline'} size={20} color={unread ? 'brand' : 'muted'} />
      </View>
      <View style={s.texts}>
        <View style={s.top}>
          <Text variant={unread ? 'bodyStrong' : 'body'} numberOfLines={2} style={s.title}>
            {notification.title}
          </Text>
          <Text variant="caption" color={unread ? 'brand' : 'subtle'}>
            {stamp}
          </Text>
        </View>
        {notification.body ? (
          <Text variant="caption" color={unread ? 'ink' : 'muted'} numberOfLines={3}>
            {notification.body}
          </Text>
        ) : null}
      </View>
      {unread ? <View style={s.dot} /> : null}
    </Pressable>
  );
});

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.md,
    minHeight: 64,
    padding: t.spacing.md + 2,
    borderRadius: t.radii.md + 2,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  unread: { borderColor: t.colors.brandTint, backgroundColor: t.colors.brandTint },
  pressed: { opacity: 0.8 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  iconUnread: { backgroundColor: t.colors.surface },
  texts: { flex: 1, gap: 2 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  title: { flex: 1 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: t.colors.brand },
}));
