/** "Delete my account" — pure view model (tested). Dates are Pakistan days; `now` is passed in. */
import { formatDate } from '@/features/buyer/kit/dates';

import type { DeletionState } from '../types';

export const DELETE_REASON_MAX = 500;
const DAY_MS = 86_400_000;

export type DeletionView =
  | { kind: 'none'; days: number }
  | {
      kind: 'pending';
      days: number;
      /** "9 Dec 2026" */
      requestedOn: string;
      deleteBy: string;
      /** Whole days until the due date (0 once it has passed). */
      daysLeft: number;
      overdue: boolean;
      reason: string | null;
    };

const safeDays = (days: unknown, fallback: number): number => (typeof days === 'number' && Number.isFinite(days) && days >= 1 ? Math.round(days) : fallback);

/** `fallbackDays` = `accountDeletionDays` from the remote config, used until the API answers. */
export const deletionView = (state: DeletionState | null | undefined, now: number, fallbackDays = 30): DeletionView => {
  const days = safeDays(state?.days, safeDays(fallbackDays, 30));
  const request = state?.request;
  if (!request || request.status !== 'pending') return { kind: 'none', days };
  const due = new Date(request.dueAt).getTime();
  const left = Number.isNaN(due) ? 0 : Math.max(0, Math.ceil((due - now) / DAY_MS));
  return {
    kind: 'pending',
    days,
    requestedOn: formatDate(request.requestedAt),
    deleteBy: formatDate(request.dueAt),
    daysLeft: left,
    overdue: !Number.isNaN(due) && due <= now,
    reason: request.reason?.trim() || null,
  };
};

/** "in 12 days" · "within a day" · "any day now" — for the pending card. */
export const daysLeftText = (daysLeft: number): string => (daysLeft <= 0 ? 'any day now' : daysLeft === 1 ? 'within a day' : `in ${daysLeft} days`);

export const deleteReasonProblem = (reason: string): string | null => (reason.trim().length > DELETE_REASON_MAX ? `Use ${DELETE_REASON_MAX} characters or fewer` : null);

/** Body of `POST /api/account/delete-request` — the password only when the account has one, the reason only when given. */
export const deletionBody = (input: { reason: string; password: string; hasPassword: boolean }): { reason?: string; currentPassword?: string } => {
  const body: { reason?: string; currentPassword?: string } = {};
  const reason = input.reason.trim();
  if (reason) body.reason = reason;
  if (input.hasPassword) body.currentPassword = input.password;
  return body;
};
