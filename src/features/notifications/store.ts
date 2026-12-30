import { create } from 'zustand';

import type { Role } from '@/session';

import { EMPTY_INBOX, inboxReducer, type Inbox, type InboxEvent } from './inbox.logic';
import type { AppNotification } from './types';

interface NotificationsState {
  /** One inbox per role. Only the ACTIVE mode's role has a live stream; the other one is as fresh as its last visit. */
  inboxes: Record<Role, Inbox>;
  /** True while the role's stream is open (false = the 60 s poll is covering). */
  live: Record<Role, boolean>;
  dispatch: (role: Role, event: InboxEvent) => void;
  setLive: (role: Role, live: boolean) => void;
}

export const useNotificationsStore = create<NotificationsState>((set) => ({
  inboxes: { buyer: EMPTY_INBOX, seller: EMPTY_INBOX },
  live: { buyer: false, seller: false },
  dispatch: (role, event) =>
    set((state) => {
      const next = inboxReducer(state.inboxes[role], event);
      return next === state.inboxes[role] ? state : { inboxes: { ...state.inboxes, [role]: next } };
    }),
  setLive: (role, live) => set((state) => (state.live[role] === live ? state : { live: { ...state.live, [role]: live } })),
}));

export type NotificationListener = (notification: AppNotification, role: Role) => void;

const listeners = new Set<NotificationListener>();

/**
 * "A notification arrived" — for features that should refetch when something
 * happens (inquiry lists, threads, orders, bookings). Returns the unsubscribe
 * function; call it from an effect's cleanup.
 *
 *   useEffect(() => onNotification((n, role) => { if (role === 'buyer') void queryClient.invalidateQueries({ queryKey }); }), []);
 */
export const onNotification = (listener: NotificationListener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Runtime only: records the arrival and tells every subscriber (a throwing listener never stops the others). */
export const emitNotification = (role: Role, notification: AppNotification, unread: number): void => {
  useNotificationsStore.getState().dispatch(role, { type: 'notification', notification, unread });
  for (const listener of [...listeners]) {
    try {
      listener(notification, role);
    } catch {
      // a subscriber's failure is its own
    }
  }
};
