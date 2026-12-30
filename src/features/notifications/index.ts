/**
 * In-app notifications — role-agnostic (buyer and seller). Public surface;
 * keep these names stable, other features import them:
 *
 *   NotificationBell           header bell with the unread badge → the notifications screen of the role
 *   useUnreadNotifications()   unread count of a role's inbox (0 when signed out)
 *   NotificationsScreen        the inbox of the ACTIVE mode's role (buyer `/notifications`, seller `/dashboard/notifications`)
 *   NotificationsRuntime       mounted once in the root layout: stream (SSE) + 60 s poll + push seam
 *   onNotification(listener)   "a notification arrived" → refetch your list / thread; returns unsubscribe
 *   useRefetchOnNotification   the same as a hook: invalidates a query-key prefix when the role gets a notification
 *   notificationTarget         notification → app path through the route map (null = no screen)
 *   notificationKeys           query keys (`privateKey(role, 'notifications', …)`)
 */
export { notificationKeys } from './api';
export { NotificationBell } from './NotificationBell';
export { NotificationsRuntime } from './NotificationsRuntime';
export { registerPushDevice, unregisterPushDevice } from './push';
export { inboxPath, notificationTarget } from './route';
export { NotificationsScreen } from './screens/NotificationsScreen';
export { onNotification, type NotificationListener } from './store';
export type { AppNotification } from './types';
export { useNotificationArrivals, useUnreadNotifications } from './unread';
export { useRefetchOnNotification } from './useRefetchOnNotification';
