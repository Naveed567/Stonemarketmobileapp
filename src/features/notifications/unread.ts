import { useMode, useSession, type Role } from '@/session';

import { useNotificationsStore } from './store';

/**
 * Unread notifications of a role's inbox (default: the active mode); 0 when
 * signed out. Live for the active mode's role (stream, or the 60 s poll while
 * the stream is down); the other role's number is as fresh as its last visit.
 */
export const useUnreadNotifications = (role?: Role): number => {
  const mode = useMode();
  const target = role ?? mode;
  const signedIn = !!useSession(target);
  const unread = useNotificationsStore((s) => s.inboxes[target].unread);
  return signedIn ? unread : 0;
};

/** Goes up by one each time a notification arrives for the role — a cheap "something happened" signal for a component. */
export const useNotificationArrivals = (role?: Role): number => {
  const mode = useMode();
  return useNotificationsStore((s) => s.inboxes[role ?? mode].arrivals);
};
