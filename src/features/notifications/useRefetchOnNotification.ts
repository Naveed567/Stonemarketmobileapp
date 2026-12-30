import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useEffect } from 'react';

import type { Role } from '@/session';

import { onNotification } from './store';

/**
 * Invalidates every query whose key starts with `prefix` when a notification
 * arrives for `role` — how lists and threads stay fresh without polling hard:
 *
 *   useRefetchOnNotification('buyer', privateKey('buyer', 'inquiries'));
 *
 * `prefix` must be stable in content (it is compared by value through its JSON).
 * `groups` narrows it to some notification groups ("Leads", "Orders", "Services" …).
 */
export const useRefetchOnNotification = (role: Role, prefix: QueryKey, groups?: readonly string[]): void => {
  const client = useQueryClient();
  const id = JSON.stringify(prefix);
  const groupId = groups ? groups.join('|') : '';
  useEffect(
    () =>
      onNotification((notification, to) => {
        if (to !== role) return;
        if (groupId && !groupId.split('|').includes(notification.group)) return;
        void client.invalidateQueries({ queryKey: JSON.parse(id) as QueryKey });
      }),
    [client, role, id, groupId],
  );
};
