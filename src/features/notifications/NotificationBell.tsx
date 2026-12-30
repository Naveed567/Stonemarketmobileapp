import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { href } from '@/navigation/links';
import { useMode, type Role } from '@/session';
import { makeStyles } from '@/theme';
import { IconButton, Text } from '@/ui';

import { badgeText, bellLabel } from './inbox.logic';
import { inboxPath } from './route';
import { useUnreadNotifications } from './unread';

/**
 * Header bell with the unread badge ("99+" above 99) → the notifications
 * screen of the role (buyer `/notifications`, seller `/dashboard/notifications`).
 * `role` defaults to the active mode.
 */
export function NotificationBell({ role }: { role?: Role }) {
  const s = useStyles();
  const router = useRouter();
  const mode = useMode();
  const target = role ?? mode;
  const unread = useUnreadNotifications(target);
  const badge = badgeText(unread);
  return (
    <View>
      <IconButton
        icon={unread > 0 ? 'notifications' : 'notifications-outline'}
        accessibilityLabel={bellLabel(unread)}
        variant="surface"
        onPress={() => router.push(href(inboxPath(target)))}
      />
      {badge ? (
        <View pointerEvents="none" style={s.badge} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text variant="caption" color="onBrand" style={s.badgeText} maxFontSizeMultiplier={1.1}>
            {badge}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.danger,
    borderWidth: 2,
    borderColor: t.colors.page,
  },
  badgeText: { fontFamily: t.fonts.bold, fontSize: 10, lineHeight: 13 },
}));
