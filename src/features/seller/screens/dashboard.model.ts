/**
 * Seller dashboard home — pure counting and "what needs attention" (tested).
 * Counts come from the lists the seller already has (`/api/listings/mine`,
 * the inquiry and order lists); nothing here invents a number.
 */
import type { IconName } from '@/ui';

import type { SellerLine, SellerLineKey } from '../lines';
import { sellerRoutes } from '../routes';

interface MediaLike {
  type: string;
  processingStatus?: string | null;
}
interface ListingLike {
  status: string;
  media?: readonly MediaLike[] | null;
}

export interface ListingCounts {
  total: number;
  live: number;
  inReview: number;
  drafts: number;
  rejected: number;
  /** Approved and waiting for its video, or a video still uploading / encoding. */
  processing: number;
  /** A video that failed to process (not on a closed listing). */
  videoFailed: number;
}

const CLOSED = ['sold', 'archived'];

export const listingCounts = (rows: readonly ListingLike[] | null | undefined): ListingCounts => {
  const out: ListingCounts = { total: 0, live: 0, inReview: 0, drafts: 0, rejected: 0, processing: 0, videoFailed: 0 };
  for (const row of rows ?? []) {
    out.total += 1;
    if (row.status === 'active') out.live += 1;
    else if (row.status === 'pending_review') out.inReview += 1;
    else if (row.status === 'draft') out.drafts += 1;
    else if (row.status === 'rejected') out.rejected += 1;
    if (CLOSED.includes(row.status)) continue;
    const videos = (row.media ?? []).filter((m) => m.type === 'video');
    const settling = videos.some((m) => m.processingStatus === 'uploading' || m.processingStatus === 'processing');
    if (row.status === 'approved_pending_encode' || settling) out.processing += 1;
    // a failed upload that was replaced by a good video is not a problem any more
    else if (videos.length > 0 && videos.every((m) => m.processingStatus === 'failed')) out.videoFailed += 1;
  }
  return out;
};

/** Stone / furniture threads the team passed on and nobody turned into an order yet. */
export const newLeads = (rows: readonly { status: string }[] | null | undefined): number => (rows ?? []).filter((r) => r.status === 'forwarded').length;

const WITH_SELLER = ['sent_to_seller', 'in_delivery'];
const ORDER_DONE = ['delivered', 'settled', 'cancelled', 'disputed'];

/** Orders handed over to the seller: prepare, dispatch, deliver. */
export const ordersWithSeller = (rows: readonly { status: string }[] | null | undefined): number => (rows ?? []).filter((r) => WITH_SELLER.includes(r.status)).length;
/** Orders that are not finished or cancelled. */
export const activeOrders = (rows: readonly { status: string }[] | null | undefined): number => (rows ?? []).filter((r) => !ORDER_DONE.includes(r.status)).length;

/** Views of the last 30 days over every item of a `/api/stats/mine` map. */
export const views30 = (map: Record<string, { views?: { d30?: number } }> | null | undefined): number => Object.values(map ?? {}).reduce((sum, e) => sum + (e.views?.d30 ?? 0), 0);

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

export interface AttentionInput {
  listings: ListingCounts | null;
  newLeads: number;
  ordersWithSeller: number;
  /** Approved lines whose current terms are not accepted ("Machinery"). */
  termsDue: readonly string[];
  /** Lines asked for and not decided yet ("Supplies"). */
  pendingLines: readonly string[];
}

export interface AttentionItem {
  key: string;
  tone: 'danger' | 'warning' | 'info';
  icon: IconName;
  title: string;
  message: string;
  /** Where the row leads; null = nothing to do but wait. */
  route: string | null;
}

/** What the seller should look at, most urgent first. Empty = all caught up. */
export const attentionItems = (input: AttentionInput): AttentionItem[] => {
  const items: AttentionItem[] = [];
  const l = input.listings;
  if (input.termsDue.length) {
    items.push({
      key: 'terms',
      tone: 'warning',
      icon: 'document-text-outline',
      title: `Accept the ${input.termsDue.join(' and ')} terms`,
      message: 'Read and accept them once before your first listing in that line.',
      route: sellerRoutes.accountLines,
    });
  }
  if (l && l.rejected > 0) {
    items.push({ key: 'rejected', tone: 'danger', icon: 'close-circle-outline', title: `${plural(l.rejected, 'listing', 'listings')} rejected`, message: 'See the reason, fix it and submit again.', route: sellerRoutes.listings });
  }
  if (l && l.videoFailed > 0) {
    items.push({ key: 'video-failed', tone: 'danger', icon: 'videocam-off-outline', title: `${plural(l.videoFailed, 'video', 'videos')} failed to process`, message: 'Open the listing and upload the video again.', route: sellerRoutes.listings });
  }
  if (input.newLeads > 0) {
    items.push({ key: 'leads', tone: 'info', icon: 'chatbubbles-outline', title: `${plural(input.newLeads, 'new lead', 'new leads')}`, message: 'Reply with availability and your best price.', route: sellerRoutes.inquiries() });
  }
  if (input.ordersWithSeller > 0) {
    items.push({ key: 'orders', tone: 'info', icon: 'cube-outline', title: `${plural(input.ordersWithSeller, 'order is', 'orders are')} with you`, message: 'Prepare and dispatch — the StoneMarket team follows each step.', route: sellerRoutes.orders() });
  }
  if (l && l.drafts > 0) {
    items.push({ key: 'drafts', tone: 'info', icon: 'create-outline', title: `${plural(l.drafts, 'draft', 'drafts')} not submitted`, message: 'Finish and submit for review to go live.', route: sellerRoutes.listings });
  }
  if (l && l.processing > 0) {
    items.push({ key: 'processing', tone: 'info', icon: 'hourglass-outline', title: `${plural(l.processing, 'video is', 'videos are')} still processing`, message: 'Nothing to do — the listing goes live when its video is ready.', route: null });
  }
  if (l && l.inReview > 0) {
    items.push({ key: 'review', tone: 'info', icon: 'time-outline', title: `${plural(l.inReview, 'listing', 'listings')} in review`, message: 'StoneMarket usually approves within a day.', route: null });
  }
  if (input.pendingLines.length) {
    items.push({ key: 'lines', tone: 'info', icon: 'layers-outline', title: `${input.pendingLines.join(', ')} — waiting for approval`, message: 'StoneMarket is reviewing your request.', route: sellerRoutes.accountLines });
  }
  return items;
};

/** Where a line's listings live. */
export const lineRoute = (key: SellerLineKey): string => (key === 'stone' ? sellerRoutes.listings : key === 'services' ? sellerRoutes.services : sellerRoutes.section(key));

/** "Add listing" for the seller's first line (stone when they have it). */
export const quickAdd = (lines: readonly Pick<SellerLine, 'key' | 'noun'>[]): { label: string; route: string } | null => {
  const first = lines[0];
  if (!first) return null;
  if (first.key === 'stone') return { label: 'Add listing', route: sellerRoutes.listingNew };
  if (first.key === 'services') return { label: 'Your services', route: sellerRoutes.services };
  return { label: `Add ${first.noun}`, route: sellerRoutes.sectionForm(first.key) };
};

export const LINE_ICONS: Record<SellerLineKey, IconName> = {
  stone: 'pricetags-outline',
  furniture: 'bed-outline',
  machinery: 'construct-outline',
  blocks: 'cube-outline',
  services: 'hammer-outline',
  supplies: 'color-fill-outline',
};

/** The line's row on the dashboard. */
export const lineRowText = (line: Pick<SellerLine, 'key' | 'label' | 'noun' | 'termsAccepted'>): { title: string; subtitle: string } => ({
  title: line.key === 'stone' ? 'Stone listings' : line.label,
  subtitle: !line.termsAccepted ? 'Accept the terms to start listing' : line.key === 'services' ? 'Provider profile, portfolio and bookings' : `Add and manage your ${line.noun}s`,
});
