/** Status labels + tones — the seller web app's wording (`configs/constants.ts`, `status-badge.tsx`). Pure. */
import type { BadgeTone } from '@/ui';

export interface StatusMeta {
  label: string;
  tone: BadgeTone;
}

export type ListingStatus = 'draft' | 'pending_review' | 'approved_pending_encode' | 'active' | 'rejected' | 'sold' | 'archived';

export const LISTING_STATUS: Record<ListingStatus, StatusMeta> = {
  draft: { label: 'Draft', tone: 'neutral' },
  pending_review: { label: 'Pending review', tone: 'warning' },
  approved_pending_encode: { label: 'Approved — encoding', tone: 'info' },
  active: { label: 'Active', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  sold: { label: 'Sold', tone: 'info' },
  archived: { label: 'Archived', tone: 'neutral' },
};

/** Stone / furniture thread statuses, plus the lead pipeline (machinery / blocks / supplies). */
export const INQUIRY_STATUS: Record<string, StatusMeta> = {
  new: { label: 'New', tone: 'neutral' },
  admin_reviewing: { label: 'Being screened', tone: 'warning' },
  forwarded: { label: 'New lead', tone: 'info' },
  converted_to_order: { label: 'Order created', tone: 'success' },
  closed: { label: 'Closed', tone: 'neutral' },
  contacted: { label: 'Contacted', tone: 'warning' },
  quoted: { label: 'Quoted', tone: 'info' },
  won: { label: 'Won', tone: 'success' },
  lost: { label: 'Lost', tone: 'neutral' },
};

export const ORDER_STATUS: Record<string, StatusMeta> = {
  new: { label: 'New', tone: 'neutral' },
  confirmed: { label: 'Confirmed', tone: 'info' },
  advance_received: { label: 'Advance received', tone: 'warning' },
  sent_to_seller: { label: 'Sent to seller', tone: 'info' },
  in_delivery: { label: 'In delivery', tone: 'info' },
  delivered: { label: 'Delivered', tone: 'success' },
  settled: { label: 'Settled', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  disputed: { label: 'Disputed', tone: 'danger' },
};

const fallback = (status: string | null | undefined): StatusMeta => ({
  label: String(status ?? '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) || '—',
  tone: 'neutral',
});

export const listingStatusMeta = (status: string | null | undefined): StatusMeta => LISTING_STATUS[status as ListingStatus] ?? fallback(status);
export const inquiryStatusMeta = (status: string | null | undefined): StatusMeta => INQUIRY_STATUS[String(status)] ?? fallback(status);
export const orderStatusMeta = (status: string | null | undefined): StatusMeta => ORDER_STATUS[String(status)] ?? fallback(status);

/** Tabs of every "my listings" screen, with the statuses each one holds. */
export const LISTING_TABS = [
  { key: 'all', label: 'All', statuses: null },
  { key: 'active', label: 'Active', statuses: ['active', 'approved_pending_encode'] },
  { key: 'review', label: 'In review', statuses: ['pending_review'] },
  { key: 'draft', label: 'Drafts', statuses: ['draft'] },
  { key: 'rejected', label: 'Rejected', statuses: ['rejected'] },
  { key: 'closed', label: 'Sold / archived', statuses: ['sold', 'archived'] },
] as const;
export type ListingTabKey = (typeof LISTING_TABS)[number]['key'];

export const inListingTab = (status: string, tab: ListingTabKey): boolean => {
  const def = LISTING_TABS.find((t) => t.key === tab);
  return !def?.statuses || (def.statuses as readonly string[]).includes(status);
};

export const countByListingTab = (rows: readonly { status: string }[]): Record<ListingTabKey, number> => {
  const out = { all: 0, active: 0, review: 0, draft: 0, rejected: 0, closed: 0 } as Record<ListingTabKey, number>;
  for (const row of rows) for (const tab of LISTING_TABS) if (inListingTab(row.status, tab.key)) out[tab.key] += 1;
  return out;
};

/** Case-insensitive "contains" over a few fields — the list screens' search box. */
export const matchesSearch = (query: string, ...fields: (string | null | undefined)[]): boolean => {
  const q = query.trim().toLowerCase();
  return !q || fields.some((f) => String(f ?? '').toLowerCase().includes(q));
};

/** Editing a row in one of these statuses sends it back to review (all sections). */
export const editSendsToReview = (status: string | null | undefined): boolean => status === 'active';
export const EDIT_LIVE_WARNING = 'This listing is live. Saving changes sends it back to StoneMarket for review — buyers will not see it until it is approved again.';
