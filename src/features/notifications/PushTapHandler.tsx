import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { api } from '@/api';
import { queryClient } from '@/api/query-client';
import { href } from '@/navigation/links';
import { logger } from '@/lib/logger';
import { sessionState } from '@/session';

import { refreshNotificationLists } from './api';
import { pushOpenPlan, type PushData } from './push.logic';
import { setupPushPresentation } from './push';
import { useNotificationsStore } from './store';

/**
 * A tap on a push (app open, in the background, or closed): opens the screen
 * of the notification on the right side of the app and marks the inbox row
 * read. Mounted once in the root layout; renders nothing.
 */
export function PushTapHandler() {
  const router = useRouter();

  useEffect(() => {
    setupPushPresentation();
    const handled = new Set<string>();

    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const { identifier, content } = response.notification.request;
      if (handled.has(identifier)) return;
      handled.add(identifier);

      const { sessions, mode, setMode } = sessionState();
      const plan = pushOpenPlan(content.data as PushData, { buyer: !!sessions.buyer, seller: !!sessions.seller });
      if (!plan) return;
      if (plan.role !== mode) setMode(plan.role);
      router.push(href(plan.path));

      if (plan.notificationId) {
        api
          .post<{ unread: number }>(`/api/notifications/${plan.notificationId}/read`, { auth: plan.role })
          .then((res) => {
            useNotificationsStore.getState().dispatch(plan.role, { type: 'count', unread: res.unread });
            return refreshNotificationLists(queryClient, plan.role);
          })
          .catch((e: unknown) => logger.debug('push: could not mark the notification read', { error: String(e) }));
      }
    };

    // The tap that started the app (cold start) — then forget it, so a reload does not replay it.
    try {
      open(Notifications.getLastNotificationResponse());
      Notifications.clearLastNotificationResponse();
    } catch (e) {
      logger.debug('push: no launch notification', { error: String(e) });
    }
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [router]);

  return null;
}
