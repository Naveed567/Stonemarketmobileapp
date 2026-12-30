/**
 * The unread counter of one role's inbox, as a reducer over what the server
 * tells us (stream events, the 60 s poll, the answers to "mark read"). Pure —
 * the zustand store in `store.ts` only holds the result.
 */
import type { AppNotification } from './types';

export interface Inbox {
  unread: number;
  /** The newest notification that arrived over the stream in this session. */
  last: AppNotification | null;
  /** Goes up by one for every arrival — lets a component react to "something new" without comparing objects. */
  arrivals: number;
}

export const EMPTY_INBOX: Inbox = { unread: 0, last: null, arrivals: 0 };

export type InboxEvent =
  /** The server's own count: stream `ready`, the poll, a "mark read" answer, another device reading. */
  | { type: 'count'; unread: number }
  | { type: 'notification'; notification: AppNotification; unread: number }
  | { type: 'read-all' }
  /** Signed out. */
  | { type: 'reset' };

const count = (value: unknown, fallback: number): number => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback);

export const inboxReducer = (inbox: Inbox, event: InboxEvent): Inbox => {
  switch (event.type) {
    case 'count': {
      const unread = count(event.unread, inbox.unread);
      return unread === inbox.unread ? inbox : { ...inbox, unread };
    }
    case 'notification':
      // The server's count wins; if it is missing the arrival itself is one more unread.
      return { unread: count(event.unread, inbox.unread + 1), last: event.notification, arrivals: inbox.arrivals + 1 };
    case 'read-all':
      return inbox.unread === 0 ? inbox : { ...inbox, unread: 0 };
    case 'reset':
      return EMPTY_INBOX;
    default:
      return inbox;
  }
};

/** "99+" above 99, "" for nothing — the bell's badge. */
export const badgeText = (unread: number): string => (unread > 99 ? '99+' : unread > 0 ? String(unread) : '');

/** Screen-reader label of the bell. */
export const bellLabel = (unread: number): string => (unread > 0 ? `Notifications, ${unread > 99 ? 'more than 99' : unread} unread` : 'Notifications');

export type StreamEventName = 'ready' | 'notification' | 'read' | 'read_all' | 'revoke';

const isNotification = (value: unknown): value is AppNotification => {
  const n = value as Partial<AppNotification> | null;
  return !!n && typeof n === 'object' && typeof n.id === 'string' && typeof n.title === 'string';
};

interface StreamFrame {
  unread?: unknown;
  notification?: unknown;
}

const parseFrame = (data: string | null | undefined): StreamFrame | null => {
  if (!data) return null;
  try {
    return JSON.parse(data) as StreamFrame | null;
  } catch {
    return null;
  }
};

/**
 * One server-sent event → what it means for the inbox. `data` is the raw JSON
 * text: `ready {unread}` · `notification {notification, unread}` ·
 * `read {ref:{id}, unread}` · `read_all {ref:null, unread:0}`. Anything
 * unreadable is dropped (null) — a bad frame never breaks the stream.
 */
export const parseStreamEvent = (name: StreamEventName, data: string | null | undefined): InboxEvent | null => {
  const payload = parseFrame(data);
  if (!payload || typeof payload !== 'object') return name === 'read_all' ? { type: 'read-all' } : null;
  const unread = payload.unread;
  switch (name) {
    case 'ready':
    case 'read':
      return typeof unread === 'number' ? { type: 'count', unread } : null;
    case 'read_all':
      return { type: 'read-all' };
    case 'notification':
      if (!isNotification(payload.notification)) return typeof unread === 'number' ? { type: 'count', unread } : null;
      return {
        type: 'notification',
        notification: { ...payload.notification, readAt: payload.notification.readAt ?? null, link: payload.notification.link ?? null },
        unread: typeof unread === 'number' ? unread : Number.NaN,
      };
    default:
      return null;
  }
};

/** Marks one row read inside a cached page list; returns the SAME array when nothing changed. */
export const markReadIn = <T extends { id: string; readAt: string | null }>(rows: readonly T[], id: string | null, at: string): readonly T[] => {
  let changed = false;
  const next = rows.map((row) => {
    if (row.readAt || (id !== null && row.id !== id)) return row;
    changed = true;
    return { ...row, readAt: at };
  });
  return changed ? next : rows;
};
