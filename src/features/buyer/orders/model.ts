/**
 * Buyer orders — pure rules (tested in model.test.ts): status wording and
 * tone, the step tracker, the history timeline, money lines. Labels are the
 * buyer site's (`/orders`). Prices go through the shared listing helpers.
 */
import { groupThousands, priceUnitSuffix } from '@/features/listings/format';

import type { BuyerOrder, OrderHistoryEntry, OrderRow, OrderVertical } from './types';

export type StatusTone = 'brand' | 'neutral' | 'success' | 'warning' | 'danger' | 'info';

/** The happy path, in order. `cancelled` and `disputed` are exits outside it. */
export const ORDER_PIPELINE = ['new', 'confirmed', 'advance_received', 'sent_to_seller', 'in_delivery', 'delivered', 'settled'] as const;

const LABELS: Record<string, string> = {
  new: 'Order placed',
  confirmed: 'Confirmed',
  advance_received: 'Advance received',
  sent_to_seller: 'Sent to seller',
  in_delivery: 'In delivery',
  delivered: 'Delivered',
  settled: 'Completed',
  cancelled: 'Cancelled',
  disputed: 'Disputed',
};

const TONES: Record<string, StatusTone> = {
  new: 'info',
  confirmed: 'brand',
  advance_received: 'brand',
  sent_to_seller: 'brand',
  in_delivery: 'warning',
  delivered: 'success',
  settled: 'success',
  cancelled: 'neutral',
  disputed: 'danger',
};

const humanise = (status: string): string => {
  const words = String(status ?? '').replace(/_/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'In progress';
};

/** "Advance received" — an unknown value (a status added later) reads as its own words. */
export const orderStatusLabel = (status: string | null | undefined): string => LABELS[String(status ?? '')] ?? humanise(String(status ?? ''));

export const orderStatusMeta = (status: string | null | undefined): { label: string; tone: StatusTone } => ({
  label: orderStatusLabel(status),
  tone: TONES[String(status ?? '')] ?? 'neutral',
});

/** Cancelled / disputed: the tracker is replaced by a note. */
export const isOrderExit = (status: string | null | undefined): boolean => status === 'cancelled' || status === 'disputed';

/** The line shown instead of the tracker for an exit (the buyer site's). */
export const exitNote = (status: string | null | undefined): string | null => (isOrderExit(status) ? `${orderStatusLabel(status)} — our team will contact you` : null);

export interface PipelineStep {
  status: string;
  label: string;
  state: 'done' | 'current' | 'todo';
}

/** The step tracker; null for an exit or an unknown status (nothing to place on the line). */
export const pipelineSteps = (status: string | null | undefined): PipelineStep[] | null => {
  const current = (ORDER_PIPELINE as readonly string[]).indexOf(String(status ?? ''));
  if (current < 0) return null;
  // The last step is an end state: once reached it is done, not "in progress".
  const finished = current === ORDER_PIPELINE.length - 1;
  return ORDER_PIPELINE.map((step, i) => ({ status: step, label: LABELS[step] as string, state: i < current || (finished && i === current) ? 'done' : i === current ? 'current' : 'todo' }));
};

/** "Step 3 of 7" for the list card and screen readers; null outside the pipeline. */
export const pipelineProgress = (status: string | null | undefined): { step: number; of: number } | null => {
  const current = (ORDER_PIPELINE as readonly string[]).indexOf(String(status ?? ''));
  return current < 0 ? null : { step: current + 1, of: ORDER_PIPELINE.length };
};

/** "Rs 12,000" · "—" when the team has not set it yet. Whole PKR, no conversion. */
export const money = (amount: number | null | undefined): string => (typeof amount === 'number' && Number.isFinite(amount) ? `Rs ${groupThousands(amount)}` : '—');

/** "Rs 450/sq ft" · "Rs 18,000/piece" · "To be confirmed". */
export const agreedPriceLabel = (order: Pick<BuyerOrder, 'agreedPriceAmount' | 'agreedPriceUnit'>): string =>
  typeof order.agreedPriceAmount === 'number' ? `Rs ${groupThousands(order.agreedPriceAmount)}${priceUnitSuffix(order.agreedPriceUnit)}` : 'To be confirmed';

/** Headline of an order: the stone (furniture: the stone used), else the listing title. */
export const orderTitle = (order: Pick<BuyerOrder, 'listing'>): string => order.listing?.stoneName?.trim() || order.listing?.title?.trim() || 'Order';

/** Second line: the listing title when it differs from the headline. */
export const orderSubtitle = (order: Pick<BuyerOrder, 'listing'>): string | null => {
  const title = order.listing?.title?.trim();
  return title && title !== orderTitle(order) ? title : null;
};

export interface PaymentLine {
  key: 'advance' | 'balance';
  label: string;
  amount: string;
  received: boolean;
  statusLabel: 'Received' | 'Pending';
}

/** Advance and balance with "Received" / "Pending" — the buyer site's two rows. */
export const paymentLines = (order: Pick<BuyerOrder, 'advanceAmount' | 'advanceStatus' | 'balanceAmount' | 'balanceStatus'>): PaymentLine[] => {
  const line = (key: PaymentLine['key'], label: string, amount: number | null, status: string | null): PaymentLine => {
    const received = status === 'received';
    return { key, label, amount: money(amount), received, statusLabel: received ? 'Received' : 'Pending' };
  };
  return [line('advance', 'Advance', order.advanceAmount, order.advanceStatus), line('balance', 'Balance (on dispatch)', order.balanceAmount, order.balanceStatus)];
};

export interface TimelineEntry {
  key: string;
  label: string;
  note: string | null;
  at: string;
  /** The newest entry — where the order stands now. */
  latest: boolean;
}

const time = (iso: string): number => {
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
};

/** The note of the first row is the team's internal wording ("Order created by admin") — buyers do not need it. */
const buyerNote = (entry: OrderHistoryEntry): string | null => {
  const note = entry.note?.trim();
  return !note || /created by admin/i.test(note) ? null : note;
};

/** The status history, newest first (the API sends oldest first; sorted again here so the order never depends on it). */
export const historyTimeline = (history: readonly OrderHistoryEntry[] | null | undefined): TimelineEntry[] => {
  const sorted = [...(history ?? [])].sort((a, b) => time(b.at) - time(a.at));
  return sorted.map((entry, i) => ({ key: entry.id || `${entry.status}:${entry.at}:${i}`, label: orderStatusLabel(entry.status), note: buyerNote(entry), at: entry.at, latest: i === 0 }));
};

/** The refund line shows while the order can still be cancelled for a refund (the buyer site's rule). */
export const showsRefundNote = (status: string | null | undefined): boolean => status === 'confirmed' || status === 'advance_received';

/** `?vertical=furniture` selects the furniture order; anything else is stone. */
export const parseOrderVertical = (param: string | string[] | null | undefined): OrderVertical => ((Array.isArray(param) ? param[0] : param) === 'furniture' ? 'furniture' : 'stone');

/** Stone + furniture in one list, newest activity first (ties by key so the order never flickers). */
export const mergeOrders = (stone: readonly BuyerOrder[] | null | undefined, furniture: readonly BuyerOrder[] | null | undefined): OrderRow[] => {
  const rows: OrderRow[] = [
    ...(stone ?? []).map((order) => ({ key: `stone:${order.id}`, vertical: 'stone' as const, order })),
    ...(furniture ?? []).map((order) => ({ key: `furniture:${order.id}`, vertical: 'furniture' as const, order })),
  ];
  return rows.sort((a, b) => time(b.order.updatedAt) - time(a.order.updatedAt) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
};

/** Only an http(s) link is opened (the dispatch proof is typed in by the team). */
export const safeProofUrl = (url: string | null | undefined): string | null => (typeof url === 'string' && /^https?:\/\/\S+$/i.test(url.trim()) ? url.trim() : null);

/** Accessibility line of a list card. */
export const orderRowLabel = (row: OrderRow): string =>
  [row.vertical === 'furniture' ? 'Furniture order' : 'Order', orderTitle(row.order), orderStatusLabel(row.order.status), agreedPriceLabel(row.order)].join(', ');
