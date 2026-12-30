/**
 * Pure rules of push (tested): what a tap on a push opens, and when the
 * permission prompt may be shown.
 */
import { inboxPath, notificationTarget, type InboxRole } from './route';

/** `data` of a push the API sends: `{ link, route, event, notificationId }` — never trusted, always re-checked. */
export type PushData = Record<string, unknown> | null | undefined;

export interface PushOpenPlan {
  /** The side of the app the notification belongs to. */
  role: InboxRole;
  /** The screen to open (the role's inbox when the app has no screen for the notification). */
  path: string;
  /** The inbox row to mark read, when the push names one. */
  notificationId: string | null;
}

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

const isSellerPath = (path: string | null): boolean => !!path && /^\/(dashboard|onboarding)(\/|\?|$)/.test(path);

/**
 * What a tap on a push does. The payload does not say which account it was
 * sent to, so the side is read from the path: seller notifications always
 * point into `/dashboard` (or `/onboarding`), everything else is the buyer's.
 * Null when that side is signed out — the tap then just opens the app.
 */
export const pushOpenPlan = (data: PushData, signedIn: Record<InboxRole, boolean>): PushOpenPlan | null => {
  const route = text(data?.route);
  const link = text(data?.link);
  if (!route && !link) return null;
  const role: InboxRole = isSellerPath(route ?? link) ? 'seller' : 'buyer';
  if (!signedIn[role]) return null;
  const id = text(data?.notificationId);
  return {
    role,
    path: notificationTarget(role, { route, link }) ?? inboxPath(role),
    notificationId: id && /^[a-f0-9]{24}$/.test(id) ? id : null,
  };
};

export type PermissionStep = 'granted' | 'ask' | 'blocked';

/** Ask only while the system would still show its prompt; a refusal is respected (the settings screen explains how to turn it on). */
export const permissionStep = (status: { granted: boolean; canAskAgain: boolean }): PermissionStep =>
  status.granted ? 'granted' : status.canAskAgain ? 'ask' : 'blocked';
