import { useEffect } from 'react';

import { PushTapHandler } from './PushTapHandler';
import { startNotificationsRuntime } from './runtime';

/**
 * Mounted ONCE in the root layout (renders nothing): keeps the notification
 * stream, the unread count and the push registration in step with the session
 * and the app state (`runtime.ts`), and opens the screen of a tapped push.
 */
export function NotificationsRuntime() {
  useEffect(() => startNotificationsRuntime(), []);
  return <PushTapHandler />;
}
