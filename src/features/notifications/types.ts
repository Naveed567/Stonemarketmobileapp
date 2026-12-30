/** Shapes of `/api/notifications` (web repo: `apps/api/src/modules/notifications/notifications.controller.ts`). */

/** One in-app notification. `link` is the WEB path; `route` (mobile requests only) is the app screen for it. */
export interface AppNotification {
  id: string;
  event: string;
  /** "Leads" | "Listings" | "Sellers" | "Orders" | "Reviews" | "Services" | "Account" | "System". */
  group: string;
  title: string;
  body: string;
  link: string | null;
  route?: string | null;
  readAt: string | null;
  createdAt: string;
}

/** `GET /api/notifications?page=&unread=1&group=` — 20 a page. */
export interface NotificationsPage {
  notifications: AppNotification[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
  unread: number;
}

/** What the list is narrowed to: everything, only unread, or one group. */
export type NotificationFilter = { kind: 'all' } | { kind: 'unread' } | { kind: 'group'; group: string };
