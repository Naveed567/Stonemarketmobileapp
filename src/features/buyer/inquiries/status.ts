/**
 * Inquiry status → the buyer's words and a badge tone, per section pipeline.
 * Labels are the buyer site's (`InquiryStatusChip`, `SupplyInquiryStatusChip`,
 * the machinery / blocks labels on /inquiries). Pure (tested).
 */
import type { InquiryVertical } from './types';

export type StatusTone = 'brand' | 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface StatusMeta {
  label: string;
  tone: StatusTone;
}

/** Stone and furniture threads: new → admin_reviewing → forwarded → converted_to_order, or closed. */
const THREAD: Record<string, StatusMeta> = {
  new: { label: 'New', tone: 'info' },
  admin_reviewing: { label: 'Being reviewed', tone: 'warning' },
  forwarded: { label: 'With seller', tone: 'brand' },
  converted_to_order: { label: 'Order created', tone: 'success' },
  closed: { label: 'Closed', tone: 'neutral' },
};

/** Machinery, blocks and supplies leads: new → contacted → quoted → won / lost (machinery keeps two legacy values). */
const LEAD: Record<string, StatusMeta> = {
  new: { label: 'Received', tone: 'info' },
  contacted: { label: 'Advisor contacted you', tone: 'warning' },
  quoted: { label: 'Quote sent', tone: 'brand' },
  won: { label: 'Completed', tone: 'success' },
  lost: { label: 'Closed', tone: 'neutral' },
  visit_arranged: { label: 'Visit arranged', tone: 'brand' },
  closed: { label: 'Closed', tone: 'neutral' },
};

const usesLeadPipeline = (vertical: InquiryVertical): boolean => vertical === 'machinery' || vertical === 'blocks' || vertical === 'supplies';

const humanise = (status: string): string => {
  const words = String(status ?? '').replace(/_/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'In progress';
};

/** Label + tone of an inquiry status. An unknown value (a status added later) reads as its own words, neutral. */
export const inquiryStatusMeta = (vertical: InquiryVertical, status: string | null | undefined): StatusMeta => {
  const table = usesLeadPipeline(vertical) ? LEAD : THREAD;
  return table[String(status ?? '')] ?? { label: humanise(String(status ?? '')), tone: 'neutral' };
};

/**
 * A thread the API refuses new messages on: stone / furniture `closed`;
 * supplies `won` / `lost` (its pipeline has no "closed"). The web hides the
 * composer for all three values whatever the section.
 */
export const isThreadClosed = (status: string | null | undefined): boolean => status === 'closed' || status === 'won' || status === 'lost';

/** The note under a closed thread (the buyer site's line). */
export const CLOSED_NOTE = 'This inquiry is closed — send a new one from the listing.';

/** True when the team turned the inquiry into an order (stone / furniture). */
export const isConverted = (status: string | null | undefined): boolean => status === 'converted_to_order';

export const VERTICAL_LABELS: Record<InquiryVertical, string> = {
  stone: 'Stone',
  furniture: 'Furniture',
  supplies: 'Supplies',
  machinery: 'Machinery',
  blocks: 'Blocks',
};
