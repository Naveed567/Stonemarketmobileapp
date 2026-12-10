/* eslint-disable */
// @generated — synced from the web repo (pakages/reports/models.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Reports (Chunk 8) — how each vertical's own statuses read in a report,
 * PURE. Tested in reports.test.ts.
 *
 * Leads: every vertical keeps its own pipeline; reports put them on ONE
 * ladder (`LEAD_STAGES`): new → working → quoted → won | lost | closed.
 *   stone / furniture   new · admin_reviewing, forwarded = working ·
 *                       converted_to_order = won · closed
 *   machinery           new · contacted, visit_arranged = working · quoted ·
 *                       won · lost · closed (legacy)
 *   blocks / supplies   new · contacted = working · quoted · won · lost
 *   services bookings   new · quoted · confirmed … settled = won (the job was
 *                       booked; a later dispute is still a booked job) ·
 *                       cancelled = lost
 */

import type { ReportVertical } from "./filters";

export type LeadStage = "new" | "working" | "quoted" | "won" | "lost" | "closed";

const BOOKING_WON = new Set(["confirmed", "advance_received", "assigned", "in_progress", "completed", "settled", "disputed"]);

export const leadStageOf = (vertical: ReportVertical, status: string | null | undefined): LeadStage => {
  const s = String(status ?? "new");
  if (s === "new") return "new";
  switch (vertical) {
    case "stone":
    case "furniture":
      return s === "converted_to_order" ? "won" : s === "closed" ? "closed" : "working";
    case "services":
      return s === "quoted" ? "quoted" : s === "cancelled" ? "lost" : BOOKING_WON.has(s) ? "won" : "working";
    default:
      // machinery · blocks · supplies
      return s === "quoted" ? "quoted" : s === "won" ? "won" : s === "lost" ? "lost" : s === "closed" ? "closed" : "working";
  }
};

/** A lead counts as converted (won) — stone / furniture also when an order exists. */
export const leadWon = (vertical: ReportVertical, status: string | null | undefined, hasOrder = false): boolean =>
  hasOrder || leadStageOf(vertical, status) === "won";

/* ---------------- listings ---------------- */

export type ListingState = "live" | "pending" | "draft" | "rejected" | "archived" | "sold";

/** Listing / provider status → report state. Approved-but-still-encoding counts as pending (not visible yet). */
export const listingStateOf = (status: string | null | undefined): ListingState => {
  switch (status) {
    case "active":
      return "live";
    case "pending_review":
    case "approved_pending_encode":
      return "pending";
    case "rejected":
      return "rejected";
    case "archived":
    case "suspended":
      return "archived";
    case "sold":
      return "sold";
    default:
      return "draft";
  }
};

/* ---------------- orders + bookings ---------------- */

/** The booking pipeline in order — a booking at step i has passed every step before it. */
export const BOOKING_FUNNEL = ["new", "quoted", "confirmed", "advance_received", "assigned", "in_progress", "completed", "settled"] as const;
export const ORDER_FUNNEL = ["new", "confirmed", "advance_received", "sent_to_seller", "in_delivery", "delivered", "settled"] as const;

/** Did a booking / order with this status reach `step`? (exits: cancelled / disputed reached nothing past new — use history when known). */
export const reachedStep = (ladder: readonly string[], status: string, step: string): boolean => {
  const at = ladder.indexOf(status);
  const want = ladder.indexOf(step);
  if (want < 0) return false;
  if (at < 0) return want === 0; // cancelled / disputed: counted as created only
  return at >= want;
};

/** Furthest step reached from a status history (falls back to the current status). */
export const furthestStep = (ladder: readonly string[], current: string, history: readonly string[] = []): string => {
  let best = ladder.indexOf(current);
  for (const h of history) best = Math.max(best, ladder.indexOf(h));
  return ladder[Math.max(0, best)];
};

/* ---------------- messaging ---------------- */

/** Groups provider error texts: ids, numbers and e-mail addresses / phone numbers masked, ≤ 120 chars. */
export const normalizeError = (err: string | null | undefined): string => {
  if (!err) return "";
  return err
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "<email>")
    .replace(/\+?\d[\d\s-]{6,}\d/g, "<number>")
    .replace(/\b[0-9a-f]{16,}\b/gi, "<id>")
    .replace(/\d+/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
};

/* ---------------- categories ---------------- */

/** The most specific node of a set (deepest; ties → first given). */
export const deepestNode = (keys: readonly string[], depthOf: (key: string) => number): string | null => {
  let best: string | null = null;
  let bestDepth = -1;
  for (const k of keys) {
    const d = depthOf(k);
    if (d > bestDepth) {
      best = k;
      bestDepth = d;
    }
  }
  return best;
};

/** Seller line ↔ report vertical (furniture rides on the Stone line). */
export const LINE_OF_VERTICAL: Record<ReportVertical, string> = {
  stone: "STONE",
  furniture: "STONE",
  machinery: "MACHINERY",
  blocks: "BLOCKS",
  services: "SERVICES",
  supplies: "SUPPLIES",
};
