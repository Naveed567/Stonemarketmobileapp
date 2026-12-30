import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { SignInPrompt } from '@/features/common/ComingSoon';
import { FeedList, StackHeader, useFeedItems } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { homeFor } from '@/navigation/route-map';
import { useIsSignedIn, useMode } from '@/session';
import { makeStyles } from '@/theme';
import { Chip, IconButton, Screen, Skeleton } from '@/ui';

import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotificationsFeed } from '../api';
import { NotificationRow } from '../components/NotificationRow';
import { filterId, groupLabel, groupsFor, notificationTarget } from '../route';
import type { AppNotification, NotificationFilter, NotificationsPage } from '../types';
import { useUnreadNotifications } from '../unread';

const pickRows = (page: NotificationsPage) => page.notifications;
const keyOf = (n: AppNotification) => n.id;

const EMPTY: Record<NotificationFilter['kind'], { title: string; message: string }> = {
  all: { title: 'No notifications yet', message: 'Replies to your inquiries, order updates and account alerts will show here.' },
  unread: { title: 'You are all caught up', message: 'There is nothing unread.' },
  group: { title: 'Nothing here yet', message: 'No notifications of this kind so far.' },
};

/**
 * The inbox of the ACTIVE mode's role (buyer route `/notifications`; the seller
 * side mounts the same component at `/dashboard/notifications`). Unread rows
 * are bold with a dot; a tap marks the row read and opens its screen through
 * the route map — or stays here when the app has no screen for it.
 */
export function NotificationsScreen() {
  const s = useStyles();
  const router = useRouter();
  const role = useMode();
  const signedIn = useIsSignedIn(role);
  const [filter, setFilter] = useState<NotificationFilter>({ kind: 'all' });
  const feed = useNotificationsFeed(role, filter, signedIn);
  const items = useFeedItems(feed.data, pickRows, keyOf);
  const unread = useUnreadNotifications(role);
  const markRead = useMarkNotificationRead(role);
  const markAll = useMarkAllNotificationsRead(role);
  const { mutate: read } = markRead;

  const open = useCallback(
    (notification: AppNotification) => {
      if (!notification.readAt) read(notification.id);
      const target = notificationTarget(role, notification);
      if (target) router.push(href(target));
    },
    [read, role, router],
  );

  const header = (
    <StackHeader
      title="Notifications"
      subtitle={signedIn && unread > 0 ? `${unread > 99 ? '99+' : unread} unread` : undefined}
      fallback={homeFor(role)}
      right={
        signedIn ? (
          <IconButton
            icon="checkmark-done-outline"
            accessibilityLabel="Mark all as read"
            variant="surface"
            disabled={unread === 0 || markAll.isPending}
            onPress={() => markAll.mutate()}
          />
        ) : null
      }
    />
  );

  if (!signedIn)
    return (
      <Screen header={header}>
        <SignInPrompt role={role} icon="notifications-outline" title="Sign in to see your notifications" message="Replies, order updates and account alerts from StoneMarket are kept here." />
      </Screen>
    );

  const selected = filterId(filter);
  const chips: { id: string; label: string; filter: NotificationFilter; count?: number }[] = [
    { id: 'all', label: 'All', filter: { kind: 'all' } },
    { id: 'unread', label: 'Unread', filter: { kind: 'unread' }, count: unread > 0 ? unread : undefined },
    ...groupsFor(role).map((group) => ({ id: `group:${group}`, label: groupLabel(group), filter: { kind: 'group', group } as NotificationFilter })),
  ];

  return (
    <Screen mode="fixed" header={header}>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
          {chips.map((chip) => (
            <Chip key={chip.id} label={chip.label} count={chip.count} selected={chip.id === selected} onPress={() => setFilter(chip.filter)} />
          ))}
        </ScrollView>
      </View>
      <FeedList
        feed={feed}
        items={items}
        keyOf={keyOf}
        renderItem={(item) => <NotificationRow notification={item} onPress={open} />}
        skeleton={<Skeleton height={76} radius={16} />}
        emptyIcon={filter.kind === 'unread' ? 'checkmark-done-outline' : 'notifications-outline'}
        emptyTitle={EMPTY[filter.kind].title}
        emptyMessage={EMPTY[filter.kind].message}
        endText="That is everything."
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  chips: { gap: t.spacing.sm, paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.xs, paddingBottom: t.spacing.md },
}));
