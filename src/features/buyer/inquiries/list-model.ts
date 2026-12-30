/**
 * The buyer's ONE inquiries list: threads (stone, furniture, supplies) and
 * status-only leads (machinery, blocks) folded into one row shape, newest
 * activity first, with a section filter. Pure (tested) — wording as the buyer
 * site's /inquiries page.
 */
import { BLOCK_QUANTITY_UNIT_LABELS } from '@shared/blocks-schema';
import { formatMachineryPrice } from '@shared/machinery-schema';

import { formatListingPrice } from '@/features/listings/format';

import type { BlockLead, InquiryMessage, InquiryVertical, MachineryLead, ThreadInquiry } from './types';

export interface InquiryRow {
  /** `<vertical>:<id>` — ids are only unique inside a section. */
  key: string;
  vertical: InquiryVertical;
  id: string;
  /** The Q- number. */
  ref: string | null;
  title: string;
  coverUrl: string | null;
  status: string;
  /** Last activity. */
  updatedAt: string;
  /** Last message ("You: …", "Seller: …", the team's reply as is) or, for a lead, what was asked. */
  preview: string;
  /** Price of the item, quantity asked … — context under the title. Never a quote: the API gives buyers none. */
  detail: string | null;
  /** True for a message thread, false for a status-only lead. */
  thread: boolean;
}

/** The sections in the order the chips show them. */
export const INQUIRY_VERTICALS: readonly InquiryVertical[] = ['stone', 'furniture', 'supplies', 'machinery', 'blocks'];

export type InquiryFilter = 'all' | InquiryVertical;

export type SectionFlags = Partial<Record<Exclude<InquiryVertical, 'stone'>, boolean>>;

/** Sections to fetch and to offer as chips: stone always, the others while their flag is on (their routers 404 otherwise). */
export const enabledVerticals = (flags: SectionFlags): InquiryVertical[] => INQUIRY_VERTICALS.filter((v) => v === 'stone' || flags[v] === true);

/** A filter that is no longer offered (its flag went off) falls back to "all". */
export const activeFilter = (filter: InquiryFilter, flags: SectionFlags): InquiryFilter => (filter === 'all' || enabledVerticals(flags).includes(filter) ? filter : 'all');

const joined = (parts: readonly (string | null | undefined | false)[]): string | null => {
  const text = parts.filter((p): p is string => typeof p === 'string' && p.trim() !== '').join(' · ');
  return text || null;
};

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** "You: …" for the buyer's own message, "Seller: …" for a seller's, the team's reply unprefixed. */
export const previewOf = (inquiry: Pick<ThreadInquiry, 'messages'>): string => {
  const last = inquiry.messages?.[inquiry.messages.length - 1];
  if (!last) return 'No messages';
  const body = String(last.body || last.preview || '').replace(/\s+/g, ' ').trim();
  return `${last.sender === 'buyer' ? 'You: ' : last.sender === 'admin' ? '' : 'Seller: '}${body}`;
};

type StonePriced = Parameters<typeof formatListingPrice>[0];

/** "Rs 1,500/sq ft" · "Price on request" for the stone listing summary inside a thread (the buyer site's `formatPrice`). */
export const stonePriceLabel = (listing: Pick<NonNullable<ThreadInquiry['listing']>, 'priceAmount' | 'priceUnit' | 'priceType'>): string =>
  formatListingPrice({
    priceAmount: listing.priceAmount,
    priceUnit: listing.priceUnit as StonePriced['priceUnit'],
    priceType: (listing.priceType ?? 'fixed') as StonePriced['priceType'],
    bagWeightKg: null,
  });

const threadPrice = (vertical: InquiryVertical, listing: NonNullable<ThreadInquiry['listing']>): string | null => (vertical === 'stone' ? stonePriceLabel(listing) : (listing.priceLabel ?? null));

export const threadRow = (vertical: 'stone' | 'furniture' | 'supplies', inquiry: ThreadInquiry): InquiryRow => {
  const listing = inquiry.listing;
  const pieces = vertical === 'furniture' && inquiry.quantity && inquiry.quantity > 1 ? plural(inquiry.quantity, 'piece', 'pieces') : vertical === 'supplies' && inquiry.quantity ? `Qty ${inquiry.quantity}` : null;
  return {
    key: `${vertical}:${inquiry.id}`,
    vertical,
    id: inquiry.id,
    ref: inquiry.refNumber ?? null,
    title: listing?.stoneName || listing?.title || (vertical === 'stone' ? 'Stone inquiry' : vertical === 'furniture' ? 'Furniture inquiry' : 'Supplies inquiry'),
    coverUrl: listing?.coverUrl ?? null,
    status: inquiry.status,
    updatedAt: inquiry.updatedAt,
    preview: previewOf(inquiry),
    detail: joined([pieces, listing ? threadPrice(vertical, listing) : null, listing?.city]),
    thread: true,
  };
};

export const machineryRow = (lead: MachineryLead): InquiryRow => ({
  key: `machinery:${lead.id}`,
  vertical: 'machinery',
  id: lead.id,
  ref: lead.refNumber ?? null,
  title: lead.listing?.title ?? 'Wanted request',
  coverUrl: lead.listing?.coverUrl ?? null,
  status: lead.status,
  updatedAt: lead.updatedAt,
  preview: lead.message?.trim() || (lead.listing ? 'Inquiry sent' : 'StoneMarket is sourcing this for you'),
  detail: lead.listing ? joined([formatMachineryPrice(lead.listing.priceAmount, lead.listing.currency), lead.listing.location]) : null,
  thread: false,
});

/** "3 blocks" · "40 tonnes" · "12 m³" — the newer quantity + unit, else the older block count. */
export const blockQuantityText = (lead: Pick<BlockLead, 'quantity' | 'quantityUnit' | 'blocksWanted'>): string | null => {
  if (lead.quantity && lead.quantity > 0) {
    const unit = lead.quantityUnit ?? 'blocks';
    if (unit === 'blocks') return plural(lead.quantity, 'block', 'blocks');
    return `${lead.quantity} ${(BLOCK_QUANTITY_UNIT_LABELS as Record<string, string>)[unit] ?? unit}`;
  }
  return lead.blocksWanted && lead.blocksWanted > 0 ? plural(lead.blocksWanted, 'block', 'blocks') : null;
};

export const blockRow = (lead: BlockLead): InquiryRow => ({
  key: `blocks:${lead.id}`,
  vertical: 'blocks',
  id: lead.id,
  ref: lead.refNumber ?? null,
  title: lead.listing?.title ?? 'Block quote request',
  coverUrl: lead.listing?.coverUrl ?? null,
  status: lead.status,
  updatedAt: lead.updatedAt,
  preview: lead.message?.trim() || 'Quote requested',
  detail: joined([blockQuantityText(lead), lead.listing?.priceLabel]),
  thread: false,
});

const time = (iso: string): number => {
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
};

/** All sections in one list — newest activity first (ties: by key, so the order never flickers) — narrowed to a section. */
export const mergeInquiryRows = (lists: readonly (readonly InquiryRow[] | null | undefined)[], filter: InquiryFilter = 'all'): InquiryRow[] =>
  lists
    .flatMap((rows) => rows ?? [])
    .filter((row) => filter === 'all' || row.vertical === filter)
    .sort((a, b) => time(b.updatedAt) - time(a.updatedAt) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

/** How many rows each chip would show. */
export const countBySection = (lists: readonly (readonly InquiryRow[] | null | undefined)[]): Record<InquiryFilter, number> => {
  const counts: Record<InquiryFilter, number> = { all: 0, stone: 0, furniture: 0, supplies: 0, machinery: 0, blocks: 0 };
  for (const row of lists.flatMap((rows) => rows ?? [])) {
    counts.all += 1;
    counts[row.vertical] += 1;
  }
  return counts;
};

/** Thread messages as `ThreadView` shows them: the buyer's own on the right, "StoneMarket" for the team, "Seller" for a seller — never a name. */
export const toThreadMessages = (
  messages: readonly InquiryMessage[] | null | undefined,
): { id: string; body: string; mine: boolean; author?: string; createdAt: string }[] =>
  (messages ?? []).map((m) => ({
    id: m.id,
    body: m.body || m.preview || '',
    mine: m.sender === 'buyer',
    author: m.sender === 'buyer' ? undefined : m.sender === 'admin' ? 'StoneMarket' : 'Seller',
    createdAt: m.createdAt,
  }));

/** Accessibility line of a list row: "Stone inquiry Q-12, Ziarat White, With seller. You: …". */
export const rowLabel = (row: InquiryRow, statusLabel: string): string =>
  [`${row.ref ?? 'Inquiry'}`, row.title, statusLabel, row.preview].filter(Boolean).join(', ');
