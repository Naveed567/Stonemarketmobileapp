/**
 * Seller orders — pure rules (tested in model.test.ts): status tabs, price
 * and money wording, the history for the kit's `Timeline`, what the seller
 * may see of the delivery. Wording is the seller web app's
 * (`dashboard/orders/page.tsx`, `shared/modules/orders/order-detail.tsx`).
 */
import { groupThousands, priceUnitSuffix } from '@/features/listings/format';

import type { TimelineEntry } from '../kit';
import { orderStatusMeta } from '../kit/status';
import type { OrderHistoryEntry, OrderVertical, SellerOrder } from './types';

export const ORDER_VERTICAL_LABELS: Record<OrderVertical, string> = { stone: 'Stone', furniture: 'Furniture' };

/** Stone always; furniture while that line is open for the seller. */
export const orderVerticals = (hasFurniture: boolean): OrderVertical[] => (hasFurniture ? ['stone', 'furniture'] : ['stone']);

/** `?vertical=furniture` selects furniture when it is allowed; anything else is stone. */
export const parseOrderVertical = (param: string | string[] | null | undefined, allowed: readonly OrderVertical[] = ['stone', 'furniture']): OrderVertical =>
  (Array.isArray(param) ? param[0] : param) === 'furniture' && allowed.includes('furniture') ? 'furniture' : 'stone';

export const orderApiBase = (vertical: OrderVertical): string => (vertical === 'furniture' ? '/api/furniture/orders' : '/api/orders');

export type OrderTabKey = 'all' | 'active' | 'yours' | 'done' | 'exit';

/** `yours` = handed over to the seller: prepare, dispatch, deliver. */
const TABS: readonly { key: OrderTabKey; label: string; statuses: readonly string[] | null }[] = [
  { key: 'all', label: 'All', statuses: null },
  { key: 'yours', label: 'With you', statuses: ['sent_to_seller', 'in_delivery'] },
  { key: 'active', label: 'Being arranged', statuses: ['new', 'confirmed', 'advance_received'] },
  { key: 'done', label: 'Delivered', statuses: ['delivered', 'settled'] },
  { key: 'exit', label: 'Cancelled / disputed', statuses: ['cancelled', 'disputed'] },
];

export const inOrderTab = (status: string, tab: OrderTabKey): boolean => {
  const def = TABS.find((t) => t.key === tab);
  return !def || !def.statuses || def.statuses.includes(status);
};

/** Chips with counts; a tab with nothing in it is left out (except "All"). */
export const orderTabChips = (rows: readonly Pick<SellerOrder, 'status'>[]): { key: OrderTabKey; label: string; count: number }[] =>
  TABS.map((t) => ({ key: t.key, label: t.label, count: rows.filter((r) => inOrderTab(r.status, t.key)).length })).filter((t) => t.key === 'all' || t.count > 0);

/** "Rs 12,000" · "—" when the team has not set it. Whole PKR, no conversion. */
export const money = (amount: number | null | undefined): string => (typeof amount === 'number' && Number.isFinite(amount) ? `Rs ${groupThousands(amount)}` : '—');

/** "Rs 450/sq ft" · "Rs 18,000/piece" · "Rs 18,000" (no unit) · "—". */
export const agreedPriceLabel = (order: Pick<SellerOrder, 'agreedPriceAmount' | 'agreedPriceUnit'>): string =>
  typeof order.agreedPriceAmount === 'number' && Number.isFinite(order.agreedPriceAmount) ? `Rs ${groupThousands(order.agreedPriceAmount)}${priceUnitSuffix(order.agreedPriceUnit)}` : '—';

/** Headline: the listing title (the web's), else "Order". */
export const orderTitle = (order: Pick<SellerOrder, 'listing'>): string => order.listing?.title?.trim() || 'Order';

/** Second line: stone (furniture: stone used) · city · ref. */
export const orderSubtitle = (order: Pick<SellerOrder, 'listing'>): string => {
  const l = order.listing;
  const stone = l?.stoneName?.trim();
  return [stone && stone !== orderTitle(order) ? stone : null, l?.city, l?.refNumber].filter(Boolean).join(' · ');
};

export interface PaymentLine {
  key: 'advance' | 'balance';
  label: string;
  /** "Rs 20,000 · received" — one string for the kit's `KeyValue`. */
  text: string;
  received: boolean;
}

/** Advance and balance with "received" / "pending" (the web's two rows). A line the team has not filled reads "—". */
export const paymentLines = (order: Pick<SellerOrder, 'advanceAmount' | 'advanceStatus' | 'balanceAmount' | 'balanceStatus'>): PaymentLine[] => {
  const line = (key: PaymentLine['key'], label: string, amount: number | null, status: string | null): PaymentLine => {
    const received = status === 'received';
    const has = typeof amount === 'number' && Number.isFinite(amount);
    return { key, label, received, text: has ? `${money(amount)} · ${received ? 'received' : 'pending'}` : status ? (received ? 'Received' : 'Pending') : '—' };
  };
  return [line('advance', 'Advance', order.advanceAmount, order.advanceStatus), line('balance', 'Balance', order.balanceAmount, order.balanceStatus)];
};

/** From these statuses on the API tells the seller where the goods go (`SELLER_SEES_DELIVERY` in the API's order-pipeline). */
const SEES_DELIVERY: readonly string[] = ['sent_to_seller', 'in_delivery', 'delivered', 'settled', 'disputed'];
export const sellerSeesDelivery = (status: string | null | undefined): boolean => SEES_DELIVERY.includes(String(status ?? ''));
export const DELIVERY_HIDDEN_NOTE = 'Shared with you once StoneMarket sends the order to you.';

/** The delivery address line: the address, the "not yet" note, or "—". */
export const deliveryAddressText = (order: Pick<SellerOrder, 'status' | 'deliveryAddress'>): string =>
  order.deliveryAddress?.trim() || (sellerSeesDelivery(order.status) ? '—' : DELIVERY_HIDDEN_NOTE);

const time = (iso: string): number => {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
};

/** The status history for the kit's `Timeline`: oldest first, the newest (current) entry last — sorted here so it never depends on the API's order. */
export const historyEntries = (history: readonly OrderHistoryEntry[] | null | undefined): TimelineEntry[] =>
  (history ?? [])
    .map((entry, i) => ({ entry, i }))
    .sort((a, b) => time(a.entry.at) - time(b.entry.at) || a.i - b.i)
    .map(({ entry, i }) => ({ key: entry.id || `${entry.status}:${entry.at}:${i}`, title: orderStatusMeta(entry.status).label, note: entry.note?.trim() || null, at: entry.at }));

/** Only an http(s) link is opened (the dispatch proof is typed in by the team). */
export const safeProofUrl = (url: string | null | undefined): string | null => (typeof url === 'string' && /^https?:\/\/\S+$/i.test(url.trim()) ? url.trim() : null);

/** What the seller should do now — one line under the status. */
export const nextStepNote = (status: string | null | undefined): string => {
  switch (status) {
    case 'new':
    case 'confirmed':
      return 'StoneMarket is confirming this order with the buyer. Keep the stock aside.';
    case 'advance_received':
      return 'The buyer has paid the advance to StoneMarket. The order will be sent to you next.';
    case 'sent_to_seller':
      return 'This order is with you. Prepare the goods — our team will coordinate pickup or dispatch with you.';
    case 'in_delivery':
      return 'The goods are on the way to the buyer.';
    case 'delivered':
      return 'Delivered. StoneMarket settles your payment next.';
    case 'settled':
      return 'This order is complete and settled.';
    case 'cancelled':
      return 'This order was cancelled. Our team will contact you if anything is needed.';
    case 'disputed':
      return 'This order is in dispute. Our team will contact you.';
    default:
      return 'The StoneMarket team manages this order.';
  }
};

export const MANAGED_NOTE = 'The StoneMarket team manages this order and will contact you on WhatsApp for pickup and payment steps.';
export const READ_ONLY_NOTE = 'Orders are read-only here. Our team updates each stage — payment, pickup and delivery — and will contact you on WhatsApp when action is needed from your side.';
