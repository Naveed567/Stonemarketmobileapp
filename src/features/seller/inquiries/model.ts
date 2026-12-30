/**
 * Seller inquiries — pure rules (tested in model.test.ts): which sections the
 * switch offers, status tabs, the list row, closed threads, bubbles. Wording
 * is the seller web app's (`dashboard/inquiries/page.tsx`, `inquiry-thread.tsx`).
 */
import { groupThousands, priceUnitSuffix } from '@/features/listings/format';
import { formatSupplyPrice } from '@shared/supplies-schema';

import type { ThreadMessage } from '../kit';
import type { InquiryListing, InquiryMessage, InquiryVertical, SellerInquiry } from './types';

export const INQUIRY_VERTICALS: readonly InquiryVertical[] = ['stone', 'furniture', 'supplies'];

export const VERTICAL_LABELS: Record<InquiryVertical, string> = { stone: 'Stone', furniture: 'Furniture', supplies: 'Supplies' };

/** Sections of the switch: stone always, furniture / supplies when that line is open for the seller. */
export const inquiryVerticals = (has: (line: 'furniture' | 'supplies') => boolean): InquiryVertical[] => INQUIRY_VERTICALS.filter((v) => v === 'stone' || has(v));

/** `?vertical=` → a section the seller may see; anything else is stone. */
export const parseInquiryVertical = (param: string | string[] | null | undefined, allowed: readonly InquiryVertical[] = INQUIRY_VERTICALS): InquiryVertical => {
  const value = Array.isArray(param) ? param[0] : param;
  return value && value !== 'stone' && (allowed as readonly string[]).includes(value) ? (value as InquiryVertical) : 'stone';
};

const BASE: Record<InquiryVertical, string> = { stone: '/api/inquiries', furniture: '/api/furniture/inquiries', supplies: '/api/supplies/inquiries' };
export const inquiryApiBase = (vertical: InquiryVertical): string => BASE[vertical];

/**
 * The API refuses new messages on these: stone / furniture `closed`, supplies
 * `won` / `lost` (its pipeline has no "closed") — the web hides the composer
 * for all three whatever the section.
 */
export const isThreadClosed = (status: string | null | undefined): boolean => status === 'closed' || status === 'won' || status === 'lost';
export const CLOSED_NOTE = 'This inquiry is closed. Replies are disabled.';
export const PRIVACY_NOTE = "The buyer's contact details stay with StoneMarket. Our team coordinates the deal — just reply here with availability and your best price.";

export const isConverted = (status: string | null | undefined): boolean => status === 'converted_to_order';

export type InquiryTabKey = 'all' | 'open' | 'order' | 'won' | 'closed';

interface TabDef {
  key: InquiryTabKey;
  label: string;
  statuses: readonly string[] | null;
}

/** Stone / furniture: a seller only ever gets `forwarded` and `converted_to_order` rows. */
const THREAD_TABS: readonly TabDef[] = [
  { key: 'all', label: 'All', statuses: null },
  { key: 'open', label: 'New leads', statuses: ['forwarded'] },
  { key: 'order', label: 'Order created', statuses: ['converted_to_order'] },
];
/** Supplies: the lead pipeline new → contacted → quoted → won / lost. */
const LEAD_TABS: readonly TabDef[] = [
  { key: 'all', label: 'All', statuses: null },
  { key: 'open', label: 'Open', statuses: ['new', 'contacted', 'quoted'] },
  { key: 'won', label: 'Won', statuses: ['won'] },
  { key: 'closed', label: 'Lost', statuses: ['lost'] },
];

export const inquiryTabs = (vertical: InquiryVertical): readonly TabDef[] => (vertical === 'supplies' ? LEAD_TABS : THREAD_TABS);

export const inInquiryTab = (vertical: InquiryVertical, status: string, tab: InquiryTabKey): boolean => {
  const def = inquiryTabs(vertical).find((t) => t.key === tab);
  return !def || !def.statuses || def.statuses.includes(status);
};

/** Chips with counts. A tab the section does not have (after switching section) falls back to "All" in `inInquiryTab`. */
export const inquiryTabChips = (vertical: InquiryVertical, rows: readonly Pick<SellerInquiry, 'status'>[]): { key: InquiryTabKey; label: string; count: number }[] =>
  inquiryTabs(vertical).map((t) => ({ key: t.key, label: t.label, count: rows.filter((r) => !t.statuses || t.statuses.includes(r.status)).length }));

/** Headline of a thread: the stone name (furniture / supplies: the title), else the listing title. */
export const inquiryTitle = (inquiry: Pick<SellerInquiry, 'listing'>): string => inquiry.listing?.stoneName?.trim() || inquiry.listing?.title?.trim() || 'Listing';

/** "Rs 450/sq ft" (stone, shared listing helper) · the API's own label (furniture) · the shared supplies formatter. */
export const inquiryPriceLabel = (vertical: InquiryVertical, listing: InquiryListing | null | undefined): string | null => {
  if (!listing) return null;
  if (listing.priceLabel) return listing.priceLabel;
  if (vertical === 'supplies') return formatSupplyPrice({ priceAmount: listing.priceAmount, currency: listing.currency, priceUnit: listing.priceUnit });
  // Stone: the buyer site's wording, from the shared unit text.
  if (listing.priceType === 'on_request' || typeof listing.priceAmount !== 'number') return 'Price on request';
  const base = `Rs ${groupThousands(listing.priceAmount)}${priceUnitSuffix(listing.priceUnit)}`;
  return listing.priceType === 'negotiable' ? `${base} (negotiable)` : base;
};

/** What a message says in one line: its text, else the API's summary of what was attached. */
export const messageText = (message: Pick<InquiryMessage, 'body' | 'preview'>): string => message.body?.trim() || message.preview?.trim() || 'Attachment';

/** Last line of a list row: "You: …" for the seller's own message (lists carry only the latest message). */
export const latestLine = (inquiry: Pick<SellerInquiry, 'messages'>): string => {
  const latest = inquiry.messages?.[inquiry.messages.length - 1];
  if (!latest) return 'No messages yet';
  return `${latest.sender === 'seller' ? 'You: ' : ''}${messageText(latest)}`;
};

/** "3 pieces · made to order" (furniture) · "Quantity asked: 40" (supplies) · null. */
export const quantityLine = (vertical: InquiryVertical, inquiry: Pick<SellerInquiry, 'quantity' | 'madeToOrder'>): string | null => {
  const n = inquiry.quantity;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 1) return null;
  if (vertical === 'furniture') return `${n} ${n === 1 ? 'piece' : 'pieces'} asked${inquiry.madeToOrder ? ' · made to order' : ''}`;
  if (vertical === 'supplies') return `Quantity asked: ${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  return null;
};

/** Second line of a list row: ref · city. */
export const inquirySubtitle = (inquiry: Pick<SellerInquiry, 'refNumber' | 'listing'>): string => [inquiry.refNumber, inquiry.listing?.refNumber, inquiry.listing?.city].filter(Boolean).join(' · ');

/** Search box of the list. */
export const inquirySearchFields = (inquiry: SellerInquiry): (string | null | undefined)[] => [inquiry.refNumber, inquiry.listing?.title, inquiry.listing?.stoneName, inquiry.listing?.refNumber, inquiry.listing?.city];

/** API messages → the kit's bubbles, oldest first whatever order they arrived in. An attachment-only message shows its summary line. */
export const toThreadMessages = (messages: readonly InquiryMessage[] | null | undefined): ThreadMessage[] =>
  [...(messages ?? [])]
    .sort((a, b) => (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0))
    .map((m) => ({ id: m.id, sender: m.sender, body: messageText(m), createdAt: m.createdAt }));

/** Names beside the bubbles — the web's. The buyer is never a name or a number. */
export const SENDER_LABELS: Record<string, string> = { admin: 'StoneMarket team', buyer: 'Buyer (via StoneMarket)' };

/* ---------- machinery / blocks: counts only (the API has no seller route for those leads) ---------- */

export interface LeadCountSource {
  id: string;
  title: string;
  refNumber?: string | null;
  status: string;
  coverUrl?: string | null;
  inquiryCount?: number | null;
  openInquiryCount?: number | null;
}

export interface LeadCountRow {
  id: string;
  title: string;
  refNumber: string | null;
  status: string;
  coverUrl: string | null;
  total: number;
  open: number;
}

const count = (n: number | null | undefined): number => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/** Listings that have at least one inquiry: most open first, then most in total (ties keep the API's order). */
export const leadCountRows = (rows: readonly LeadCountSource[] | null | undefined): LeadCountRow[] =>
  (rows ?? [])
    .map((r) => ({ id: r.id, title: r.title, refNumber: r.refNumber ?? null, status: r.status, coverUrl: r.coverUrl ?? null, total: count(r.inquiryCount), open: Math.min(count(r.openInquiryCount), count(r.inquiryCount)) }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.open - a.open || b.total - a.total);

export const leadTotals = (rows: readonly LeadCountRow[]): { total: number; open: number } => rows.reduce((sum, r) => ({ total: sum.total + r.total, open: sum.open + r.open }), { total: 0, open: 0 });

/** "2 inquiries · StoneMarket is handling 1" — `noun` = ["inquiry", "inquiries"] or ["quote request", "quote requests"]. */
export const leadCountLine = (row: Pick<LeadCountRow, 'total' | 'open'>, noun: readonly [string, string]): string =>
  `${row.total} ${row.total === 1 ? noun[0] : noun[1]}${row.open > 0 ? ` · StoneMarket is handling ${row.open}` : ' · all closed'}`;
