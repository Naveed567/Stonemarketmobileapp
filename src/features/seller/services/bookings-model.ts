/**
 * Bookings from the provider's seat — pure (tested in bookings-model.test.ts).
 *
 * What the provider may DO comes from the API (`providerAccept`,
 * `providerStart`, `providerComplete` in fixers.controller.ts) and the shared
 * pipeline (`BOOKING_NEXT`); what the provider may SEE is whatever
 * `shieldBooking(b, "seller")` sent — nothing here computes a total, an
 * advance or a buyer contact.
 */
import { BOOKING_RAIL, BOOKING_STATUS_LABELS, SERVICE_TYPE_LABELS, bookingTransitionAllowed, subcategoryLabel, type BookingStatus, type ServiceType } from '@shared/fixers-schema';

import { formatDate, formatMoney } from '../kit/format';
import type { StatusMeta } from '../kit/status';
import type { ProviderBooking, ProviderQuote } from './types';

export type ProviderAction = 'accept' | 'start' | 'complete';

/** Statuses in which `POST /bookings/:id/accept` is taken (`providerAccept`). */
export const ACCEPTABLE_STATUSES: readonly BookingStatus[] = ['quoted', 'confirmed', 'advance_received', 'assigned'];
/** Where each status step of the provider leads (`providerStart` / `providerComplete` run the shared transition check). */
export const STEP_TARGET: Record<Exclude<ProviderAction, 'accept'>, BookingStatus> = { start: 'in_progress', complete: 'completed' };
/** The status the web offers each step from. */
export const STEP_FROM: Record<Exclude<ProviderAction, 'accept'>, BookingStatus> = { start: 'assigned', complete: 'in_progress' };

type ActionInput = Pick<ProviderBooking, 'status' | 'providerAcceptedAt'> & { quote: Pick<ProviderQuote, 'labourAmount'> };

/** The buttons the provider has on a booking, in order. */
export const providerActions = (b: ActionInput): ProviderAction[] => {
  const out: ProviderAction[] = [];
  if (b.quote.labourAmount != null && !b.providerAcceptedAt && (ACCEPTABLE_STATUSES as readonly string[]).includes(b.status)) out.push('accept');
  if (b.status === STEP_FROM.start && bookingTransitionAllowed(b.status, STEP_TARGET.start)) out.push('start');
  if (b.status === STEP_FROM.complete && bookingTransitionAllowed(b.status, STEP_TARGET.complete)) out.push('complete');
  return out;
};

export const ACTION_COPY: Record<ProviderAction, { label: string; confirmTitle: string; confirmText: string; done: string }> = {
  accept: {
    label: 'Accept this quote',
    confirmTitle: 'Accept this quote?',
    confirmText: 'You agree to do this job for the labour amount shown, minus the StoneMarket fee on the quote.',
    done: 'Quote accepted.',
  },
  start: { label: 'Mark started', confirmTitle: 'Mark the job as started?', confirmText: 'StoneMarket and the buyer are told that work has begun.', done: 'Marked as started.' },
  complete: {
    label: 'Mark finished',
    confirmTitle: 'Mark the job as finished?',
    confirmText: 'The buyer is asked to confirm the work. Your payout follows once they do.',
    done: 'Marked as finished.',
  },
};

/** The thread is closed on a cancelled or settled booking (`postBookingMessage`). */
export const threadOpen = (status: string): boolean => status !== 'cancelled' && status !== 'settled';
export const THREAD_CLOSED_TEXT = 'This booking is closed — the thread is read-only.';

const TONES: Record<BookingStatus, StatusMeta['tone']> = {
  new: 'neutral',
  quoted: 'warning',
  confirmed: 'info',
  advance_received: 'info',
  assigned: 'success',
  in_progress: 'success',
  completed: 'info',
  settled: 'neutral',
  cancelled: 'danger',
  disputed: 'danger',
};
export const bookingStatusMeta = (status: string): StatusMeta => ({
  label: BOOKING_STATUS_LABELS[status as BookingStatus] ?? status.replace(/_/g, ' '),
  tone: TONES[status as BookingStatus] ?? 'neutral',
});

export type BookingFilterKey = 'all' | 'offers' | 'jobs' | 'done' | 'closed';
export const BOOKING_FILTERS: readonly { key: BookingFilterKey; label: string; statuses: readonly BookingStatus[] | null }[] = [
  { key: 'all', label: 'All', statuses: null },
  { key: 'offers', label: 'Quotes', statuses: ['quoted', 'confirmed', 'advance_received'] },
  { key: 'jobs', label: 'Jobs', statuses: ['assigned', 'in_progress'] },
  { key: 'done', label: 'Finished', statuses: ['completed', 'settled'] },
  { key: 'closed', label: 'Cancelled / disputed', statuses: ['cancelled', 'disputed'] },
];
export const inBookingFilter = (status: string, key: BookingFilterKey): boolean => {
  const def = BOOKING_FILTERS.find((f) => f.key === key);
  return !def?.statuses || (def.statuses as readonly string[]).includes(status);
};
export const countByBookingFilter = (rows: readonly { status: string }[]): Record<BookingFilterKey, number> => {
  const out = {} as Record<BookingFilterKey, number>;
  for (const f of BOOKING_FILTERS) out[f.key] = rows.filter((r) => inBookingFilter(r.status, f.key)).length;
  return out;
};
/** Bookings that still need something from the provider or are being worked on. */
export const openBookings = (rows: readonly { status: string }[]): number => rows.filter((r) => inBookingFilter(r.status, 'offers') || inBookingFilter(r.status, 'jobs')).length;
export const toAccept = (rows: readonly ActionInput[]): number => rows.filter((r) => providerActions(r).includes('accept')).length;

export const serviceLabel = (b: Pick<ProviderBooking, 'serviceType' | 'speciality'>): string =>
  [SERVICE_TYPE_LABELS[b.serviceType as ServiceType] ?? b.serviceType, b.speciality ? subcategoryLabel(b.serviceType, b.speciality) : null].filter(Boolean).join(' · ');

export const bookingTitle = (b: Pick<ProviderBooking, 'refNumber' | 'serviceType' | 'speciality'>): string => [b.refNumber, serviceLabel(b)].filter(Boolean).join(' · ');

/** "Lahore · 1200 sq ft · Ziarat White · 5 Jan 2027" */
export const bookingSubtitle = (b: Pick<ProviderBooking, 'city' | 'areaSqft' | 'stoneText' | 'preferredDate' | 'startDate'>): string =>
  [b.city, b.areaSqft ? `${b.areaSqft} sq ft` : null, b.stoneText, formatDate(b.startDate ?? b.preferredDate) || null].filter(Boolean).join(' · ');

/** "Payout Rs 54,000" once StoneMarket has quoted; null before. Uses the API's payout only. */
export const payoutText = (quote: ProviderQuote): string | null => (quote.labourAmount != null && quote.payoutAmount != null ? `Payout ${formatMoney(quote.payoutAmount)}` : null);

export interface QuoteLine {
  key: 'labour' | 'materials' | 'fee' | 'payout';
  label: string;
  value: string;
  tone?: 'warning' | 'brand';
  strong?: boolean;
}

/**
 * The quote as the provider may see it — labour, materials, the StoneMarket
 * fee line, the payout. Empty until StoneMarket has quoted. Never a total or
 * an advance: the API does not send them to the provider and none is derived.
 */
export const quoteLines = (quote: ProviderQuote): QuoteLine[] => {
  if (quote.labourAmount == null) return [];
  const lines: QuoteLine[] = [{ key: 'labour', label: `Labour${quote.labourRate ? ` (${formatMoney(quote.labourRate)} rate)` : ''}`, value: formatMoney(quote.labourAmount) }];
  if (quote.materialsAmount != null) lines.push({ key: 'materials', label: 'Materials', value: formatMoney(quote.materialsAmount) });
  lines.push({
    key: 'fee',
    label: `StoneMarket fee${quote.feeMode === 'percent' && quote.feeValue != null ? ` (${quote.feeValue}% of labour)` : ''}`,
    value: quote.feeAmount != null ? `− ${formatMoney(quote.feeAmount)}` : 'to be agreed',
    tone: 'warning',
  });
  lines.push({ key: 'payout', label: 'Your payout after the buyer confirms completion', value: formatMoney(quote.payoutAmount), tone: 'brand', strong: true });
  return lines;
};
export const NOT_QUOTED_TEXT = 'StoneMarket has not quoted this job yet.';
export const CONTACT_HIDDEN_TEXT = "The buyer's name and phone appear here once StoneMarket assigns you the job.";
export const ADDRESS_HIDDEN_TEXT = 'Shared once assigned';

/** Position on the progress rail; -1 for cancelled / disputed. */
export const railIndex = (status: string): number => BOOKING_RAIL.indexOf(status as BookingStatus);

export const timelineEntries = (history: ProviderBooking['statusHistory']): { key: string; title: string; note: string | null; at: string }[] =>
  history.map((h, i) => ({ key: `${i}-${h.status}-${h.at}`, title: bookingStatusMeta(h.status).label, note: h.note ?? null, at: h.at }));

/** Digits for a wa.me link: a Pakistani "03…" number becomes "923…". */
export const waDigits = (phone: string): string => {
  const d = phone.replace(/[^\d]/g, '');
  if (d.startsWith('00')) return d.slice(2);
  if (d.startsWith('0') && d.length === 11) return `92${d.slice(1)}`;
  return d;
};
export const telUrl = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;
