/**
 * Where a notification leads, and which filters its inbox offers. Pure
 * (tested): everything goes through the route map, so a notification can only
 * open a screen the app really has.
 */
import { MOBILE_FALLBACK_ROUTE, mobileRouteFor } from '@shared/mobile-schema';
import { NOTIFY_GROUPS, eventsFor } from '@shared/notify-schema';

import { resolveLink } from '@/navigation/route-map';

import type { AppNotification, NotificationFilter } from './types';

export type InboxRole = 'buyer' | 'seller';

/** The notifications screen of a role (buyer `/notifications`, seller `/dashboard/notifications`). */
export const inboxPath = (role: InboxRole): string => MOBILE_FALLBACK_ROUTE[role];

const barePath = (path: string): string => path.split(/[?#]/)[0]!.replace(/\/+$/, '') || '/';

/**
 * The app path a tap on the notification opens, or null to stay on the list:
 * `route` from the API (mobile requests) — else derived from the web `link`
 * the same way the API does — resolved through the route map. Null when the
 * app has no screen for it, when it is the inbox itself, or when it belongs
 * to the other side of the app.
 */
export const notificationTarget = (role: InboxRole, notification: Pick<AppNotification, 'route' | 'link'>): string | null => {
  const candidate = typeof notification.route === 'string' && notification.route.trim() ? notification.route.trim() : mobileRouteFor(role, notification.link);
  // Only in-app paths: an absolute URL in a payload never navigates.
  if (!candidate.startsWith('/') || candidate.startsWith('//')) return null;
  const resolved = resolveLink(candidate);
  if (!resolved) return null;
  if (resolved.mode !== null && resolved.mode !== role) return null;
  if (barePath(resolved.path) === inboxPath(role)) return null;
  return resolved.path;
};

/** The groups a role can receive notifications in, in catalogue order (buyer: Leads, Orders, Services, Account). */
export const groupsFor = (role: InboxRole): string[] => {
  const used = new Set(eventsFor(role).map((e) => e.group as string));
  return (NOTIFY_GROUPS as readonly string[]).filter((g) => used.has(g));
};

/** Chip labels in the words of each side ("Leads" is desk language — buyers and sellers say "Inquiries"). */
export const groupLabel = (group: string): string => (group === 'Leads' ? 'Inquiries' : group);

/** Filter → the query string of `GET /api/notifications`. */
export const filterQuery = (filter: NotificationFilter): { unread?: '1'; group?: string } =>
  filter.kind === 'unread' ? { unread: '1' } : filter.kind === 'group' ? { group: filter.group } : {};

/** Stable id of a filter (query keys, chip selection). */
export const filterId = (filter: NotificationFilter): string => (filter.kind === 'group' ? `group:${filter.group}` : filter.kind);
