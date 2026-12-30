import { useMutation, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';

import { api, errorMessage } from '@/api';
import { usePagedFeed, type FeedPage } from '@/features/buyer/kit/FeedList';
import { privateKey, type Role } from '@/session';
import { showToast } from '@/ui';

import { markReadIn } from './inbox.logic';
import { filterId, filterQuery } from './route';
import { useNotificationsStore } from './store';
import type { AppNotification, NotificationFilter, NotificationsPage } from './types';

/** Everything of a role's inbox lives under `privateKey(role, 'notifications', …)` — sign-out removes it. */
export const notificationKeys = {
  all: (role: Role) => privateKey(role, 'notifications'),
  lists: (role: Role) => privateKey(role, 'notifications', 'list'),
  list: (role: Role, filter: NotificationFilter) => privateKey(role, 'notifications', 'list', filterId(filter)),
};

type ListPage = NotificationsPage & FeedPage;

/** The inbox, 20 a page, newest first (`GET /api/notifications?page=&unread=1&group=`). */
export const useNotificationsFeed = (role: Role, filter: NotificationFilter, enabled: boolean) =>
  usePagedFeed<ListPage>(
    notificationKeys.list(role, filter),
    async (page, signal) => {
      const res = await api.get<NotificationsPage>('/api/notifications', { auth: role, signal, query: { page, ...filterQuery(filter) } });
      useNotificationsStore.getState().dispatch(role, { type: 'count', unread: res.unread });
      return { ...res, notifications: res.notifications ?? [], hasMore: res.page < res.pages };
    },
    { enabled },
  );

/** `GET /api/notifications/unread-count` — the poll while the stream is down, and the session probe after `revoke`. */
export const fetchUnreadCount = async (role: Role): Promise<number> => {
  const res = await api.get<{ unread: number }>('/api/notifications/unread-count', { auth: role, timeoutMs: 10_000 });
  useNotificationsStore.getState().dispatch(role, { type: 'count', unread: res.unread });
  return res.unread;
};

/** Marks rows read in every cached list of the role (`id` null = all). "Unread only" lists are refetched instead. */
const markCached = (client: QueryClient, role: Role, id: string | null): void => {
  const at = new Date().toISOString();
  client.setQueriesData<InfiniteData<ListPage>>({ queryKey: notificationKeys.lists(role) }, (data) => {
    if (!data) return data;
    let changed = false;
    const pages = data.pages.map((page) => {
      const rows = markReadIn(page.notifications, id, at);
      if (rows === page.notifications) return page;
      changed = true;
      return { ...page, notifications: rows as AppNotification[] };
    });
    return changed ? { ...data, pages } : data;
  });
};

/** Lists that depend on the read state (the "Unread" filter) or may be stale after a change elsewhere. */
export const refreshNotificationLists = (client: QueryClient, role: Role): Promise<void> => client.invalidateQueries({ queryKey: notificationKeys.lists(role) });

/** `POST /api/notifications/:id/read` — optimistic; the answer carries the new unread count. */
export const useMarkNotificationRead = (role: Role) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<{ unread: number }>(`/api/notifications/${id}/read`, { auth: role }),
    onMutate: (id) => markCached(client, role, id),
    onSuccess: (res) => useNotificationsStore.getState().dispatch(role, { type: 'count', unread: res.unread }),
    // A failed "mark read" is not worth a message: the row simply shows unread again after the refetch.
    onError: () => void refreshNotificationLists(client, role),
  });
};

/** `POST /api/notifications/read-all`. */
export const useMarkAllNotificationsRead = (role: Role) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ marked: number; unread: number }>('/api/notifications/read-all', { auth: role }),
    onSuccess: (res) => {
      markCached(client, role, null);
      useNotificationsStore.getState().dispatch(role, { type: 'read-all' });
      void client.invalidateQueries({ queryKey: notificationKeys.list(role, { kind: 'unread' }) });
      showToast({ kind: 'success', message: res.marked > 0 ? 'All notifications marked as read.' : 'Nothing left to read.' });
    },
    onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Could not mark everything as read. Try again.') }),
  });
};
