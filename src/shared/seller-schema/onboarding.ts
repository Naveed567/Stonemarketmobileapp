/* eslint-disable */
// @generated — synced from the web repo (pakages/seller-schema/onboarding.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Seller onboarding (Chunk 5) — PURE, shared by the API, the seller wizard and
 * the admin review queue. Tested in onboarding.test.ts:
 *   npx ts-node -T -P prisma/tsconfig.json pakages/seller-schema/onboarding.test.ts
 *
 * Steps: account → business → lines → documents → terms → review → first_listing.
 * The state is DERIVED from the profile row (+ its documents and listing
 * counts); `onboardingStep` on the row only marks a wizard row and where the
 * seller last saved.
 *
 * Legacy rule: a SellerProfile with no `onboardingStep` was created before the
 * wizard (old one-page form, concierge dealers, seeds). It is never pushed
 * through the wizard: business → terms count as done, a pending row counts as
 * submitted (it was, under the old form), a verified row is complete.
 *
 * "What do you sell" is data-driven: ONBOARDING_LINES (title, description,
 * categories, short questions, first-listing link) × `declarableLines`
 * (country + feature flags). Adding a line = adding data here.
 */

import {
  LINE_TERMS,
  SELLER_TERMS,
  VERTICAL_HINTS,
  declarableLines,
  isTermsLine,
  lineTermsCurrent,
  normalizeVerticals,
  type LineFlags,
  type LineTermsRecord,
  type TermsLine,
  type Vertical,
} from "./index";
import { SERVICE_TYPES, SERVICE_TYPE_LABELS } from "../fixers-schema";
import { lineCategoryLabels } from "../catalog-schema";

/* ---------------- steps ---------------- */

export const ONBOARDING_STEPS = ["account", "business", "lines", "documents", "terms", "review", "first_listing"] as const;
export type OnboardingStepKey = (typeof ONBOARDING_STEPS)[number];
export const isOnboardingStep = (v: unknown): v is OnboardingStepKey =>
  typeof v === "string" && (ONBOARDING_STEPS as readonly string[]).includes(v);

export const ONBOARDING_STEP_LABELS: Record<OnboardingStepKey, string> = {
  account: "Account",
  business: "Business details",
  lines: "What you sell",
  documents: "Documents",
  terms: "Terms",
  review: "Review",
  first_listing: "First listing",
};

/** The steps a seller fills in (and the admin may send back with "Request changes"). */
export const EDITABLE_STEPS = ["business", "lines", "documents", "terms"] as const;
export type EditableStep = (typeof EDITABLE_STEPS)[number];
export const isEditableStep = (v: unknown): v is EditableStep =>
  typeof v === "string" && (EDITABLE_STEPS as readonly string[]).includes(v);

export type StepStatus = "done" | "current" | "todo" | "blocked";

/* ---------------- product lines (data-driven) ---------------- */

export interface QuestionOption {
  value: string;
  label: string;
}
export interface LineQuestion {
  key: string;
  label: string;
  kind: "multi" | "single" | "yesno" | "text";
  options?: readonly QuestionOption[];
  required: boolean;
  hint?: string;
  /** text answers: max length */
  max?: number;
}
export interface OnboardingLine {
  line: Vertical;
  title: string;
  description: string;
  /** Short category chips under the tick — from the catalogue (LINE_CATEGORY_NODES in pakages/catalog-schema). */
  categories: readonly string[];
  questions: readonly LineQuestion[];
  firstListing: { href: string; label: string };
}

const opts = (pairs: [string, string][]): QuestionOption[] => pairs.map(([value, label]) => ({ value, label }));

export const ONBOARDING_LINES: Record<Vertical, OnboardingLine> = {
  STONE: {
    line: "STONE",
    title: "Stone — slabs & tiles",
    description: VERTICAL_HINTS.STONE,
    categories: lineCategoryLabels("STONE"),
    questions: [
      {
        key: "productTypes",
        label: "What do you stock?",
        kind: "multi",
        required: true,
        options: opts([
          ["slabs", "Slabs"],
          ["tiles", "Tiles"],
          ["kitchen_tops", "Kitchen tops & vanities"],
          ["stairs_skirting", "Stairs & skirting"],
          ["cladding_mosaic", "Cladding & mosaic"],
          ["chips_powder", "Chips, powder & pebbles"],
          ["finished_pieces", "Finished pieces"],
          ["landscape", "Paving, kerbs & coping"],
          ["architectural", "Columns, balustrades & fireplaces"],
          ["memorials", "Headstones & memorials"],
          ["engineered", "Quartz, sintered & engineered stone"],
        ]),
      },
      { key: "furniture", label: "Do you also sell stone furniture & decor?", kind: "yesno", required: false, hint: "Tables, basins, fountains — approved together with Stone." },
    ],
    firstListing: { href: "/dashboard/listings/new", label: "Add your first stone listing" },
  },
  MACHINERY: {
    line: "MACHINERY",
    title: "Machinery — new / used",
    description: VERTICAL_HINTS.MACHINERY,
    categories: lineCategoryLabels("MACHINERY"),
    questions: [
      { key: "condition", label: "New or used machines?", kind: "single", required: true, options: opts([["new", "New"], ["used", "Used"], ["both", "Both"]]) },
      { key: "brands", label: "Main brands (optional)", kind: "text", required: false, max: 200, hint: "e.g. Breton, Pedrini, Simec" },
    ],
    firstListing: { href: "/dashboard/machinery/new", label: "Add your first machine" },
  },
  BLOCKS: {
    line: "BLOCKS",
    title: "Blocks — rough blocks for export / import",
    description: VERTICAL_HINTS.BLOCKS,
    categories: lineCategoryLabels("BLOCKS"),
    questions: [
      {
        key: "direction",
        label: "Which way do your blocks go?",
        kind: "single",
        required: true,
        options: opts([["export", "Export — from Pakistani quarries"], ["import", "Import — from quarries outside Pakistan"]]),
      },
    ],
    firstListing: { href: "/dashboard/blocks/new", label: "Add your first block lot" },
  },
  SERVICES: {
    line: "SERVICES",
    title: "Services — installation, polishing, edge work, etc.",
    description: VERTICAL_HINTS.SERVICES,
    categories: lineCategoryLabels("SERVICES"),
    questions: [
      { key: "serviceType", label: "Main service", kind: "single", required: true, options: SERVICE_TYPES.map((t) => ({ value: t, label: SERVICE_TYPE_LABELS[t] })) },
    ],
    firstListing: { href: "/dashboard/services/profile", label: "Set up your provider profile" },
  },
  SUPPLIES: {
    line: "SUPPLIES",
    title: "Supplies — tools, abrasives, chemicals & accessories",
    description: VERTICAL_HINTS.SUPPLIES,
    categories: lineCategoryLabels("SUPPLIES"),
    questions: [
      {
        key: "brandRole",
        label: "Do you sell your own brand or distribute brands?",
        kind: "single",
        required: true,
        options: opts([["own_brand", "Our own brand"], ["distributor", "We distribute other brands"], ["both", "Both"]]),
      },
      { key: "brands", label: "Main brands (optional)", kind: "text", required: false, max: 200, hint: "e.g. Tenax, Akemi, your own brand" },
    ],
    firstListing: { href: "/dashboard/supplies/new", label: "Add your first supply listing" },
  },
};

/** The rows of the "What do you sell" step for a country (same rule as sign-up). */
export const onboardingLinesFor = (country: string | null | undefined, flags: LineFlags): OnboardingLine[] =>
  declarableLines(country, flags).map((l) => ONBOARDING_LINES[l]);

/** `?line=` pre-tick (stone | furniture | blocks | machinery | services | supplies) → line + answers to seed. */
export const lineFromParam = (param: string | null | undefined): { line: Vertical; answers?: LineAnswers } | null => {
  const p = String(param ?? "").toLowerCase();
  if (p === "furniture") return { line: "STONE", answers: { furniture: "yes" } };
  const u = p.toUpperCase();
  return u === "STONE" || u === "MACHINERY" || u === "BLOCKS" || u === "SERVICES" || u === "SUPPLIES" ? { line: u } : null;
};

/* ---------------- answers ---------------- */

export type LineAnswers = Record<string, string | string[]>;
export type OnboardingAnswers = Partial<Record<Vertical, LineAnswers>>;

/** Keep only known questions with valid values (silently drops the rest). */
export const cleanLineAnswers = (line: Vertical, raw: unknown): LineAnswers => {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out: LineAnswers = {};
  for (const q of ONBOARDING_LINES[line].questions) {
    const v = src[q.key];
    const allowed = (q.options ?? []).map((o) => o.value);
    if (q.kind === "multi") {
      const list = Array.isArray(v) ? [...new Set(v.map(String))].filter((x) => allowed.includes(x)) : [];
      if (list.length) out[q.key] = list;
    } else if (q.kind === "single") {
      if (typeof v === "string" && allowed.includes(v)) out[q.key] = v;
    } else if (q.kind === "yesno") {
      if (v === "yes" || v === "no") out[q.key] = v;
      else if (v === true) out[q.key] = "yes";
      else if (v === false) out[q.key] = "no";
    } else {
      const t = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, q.max ?? 200) : "";
      if (t) out[q.key] = t;
    }
  }
  return out;
};

/** Required questions without an answer, as labels. */
export const missingAnswers = (line: Vertical, answers: LineAnswers | null | undefined): string[] =>
  ONBOARDING_LINES[line].questions
    .filter((q) => q.required)
    .filter((q) => {
      const v = answers?.[q.key];
      return Array.isArray(v) ? v.length === 0 : !v;
    })
    .map((q) => q.label);

export const answersOf = (raw: unknown): OnboardingAnswers => {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out: OnboardingAnswers = {};
  for (const l of Object.keys(ONBOARDING_LINES) as Vertical[]) if (src[l]) out[l] = cleanLineAnswers(l, src[l]);
  return out;
};

/** Human answer text for the admin queue ("Slabs, Tiles · furniture: yes"). */
export const answerText = (line: Vertical, answers: LineAnswers | null | undefined): string =>
  ONBOARDING_LINES[line].questions
    .map((q) => {
      const v = answers?.[q.key];
      if (!v || (Array.isArray(v) && !v.length)) return "";
      const label = (x: string) => q.options?.find((o) => o.value === x)?.label ?? x;
      const text = Array.isArray(v) ? v.map(label).join(", ") : q.kind === "yesno" ? v : label(v);
      return `${q.label.replace(/\?$/, "").replace(/ \(optional\)$/, "")}: ${text}`;
    })
    .filter(Boolean)
    .join(" · ");

/* ---------------- documents (rules in ONE constant) ---------------- */

export const DOCUMENT_KINDS = ["cnic_front", "cnic_back", "ntn", "business_registration", "shop_photo", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
export const isDocumentKind = (v: unknown): v is DocumentKind => typeof v === "string" && (DOCUMENT_KINDS as readonly string[]).includes(v);

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  cnic_front: "CNIC — front",
  cnic_back: "CNIC — back",
  ntn: "NTN / registration certificate",
  business_registration: "Business registration document",
  shop_photo: "Shop / yard photo",
  other: "Other document",
};

export const DOCUMENT_STATUSES = ["pending", "accepted", "rejected"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export interface DocumentRule {
  /** Satisfied when EVERY kind of ANY one group has a document that is not rejected. */
  anyOf: readonly (readonly DocumentKind[])[];
  optional: readonly DocumentKind[];
  /** What the seller is asked for, in one line. */
  ask: string;
}

/** Required documents per seller country ("default" = everywhere else). Change the rules here only. */
export const DOCUMENT_RULES: Record<"PK" | "default", DocumentRule> = {
  PK: {
    anyOf: [["cnic_front", "cnic_back"], ["ntn"]],
    optional: ["shop_photo", "other"],
    ask: "CNIC front and back, or your NTN / registration certificate",
  },
  default: {
    anyOf: [["business_registration"]],
    optional: ["shop_photo", "other"],
    ask: "Your business registration document",
  },
};
export const documentRulesFor = (country: string | null | undefined): DocumentRule =>
  (country ?? "PK").toUpperCase() === "PK" ? DOCUMENT_RULES.PK : DOCUMENT_RULES.default;
/** Kinds offered for upload to a seller in this country. */
export const documentKindsFor = (country: string | null | undefined): DocumentKind[] => {
  const r = documentRulesFor(country);
  return [...new Set([...r.anyOf.flat(), ...r.optional])];
};

export const DOCUMENT_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  perKind: 3,
  mimes: ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"] as readonly string[],
} as const;

export interface DocLike {
  kind: string;
  status: string;
}

/** Missing document text for the documents step ([] = satisfied). */
export const documentsMissing = (country: string | null | undefined, docs: readonly DocLike[] | null | undefined): string[] => {
  const live = new Set((docs ?? []).filter((d) => d.status !== "rejected").map((d) => d.kind));
  const rule = documentRulesFor(country);
  if (rule.anyOf.some((group) => group.every((k) => live.has(k)))) return [];
  const rejected = (docs ?? []).filter((d) => d.status === "rejected" && !live.has(d.kind)).map((d) => d.kind);
  const out = [rule.ask];
  for (const k of [...new Set(rejected)]) if (isDocumentKind(k)) out.push(`${DOCUMENT_KIND_LABELS[k]} was not accepted — upload a new one`);
  return out;
};

/* ---------------- admin change requests ---------------- */

export interface OnboardingChanges {
  message: string;
  /** Steps still to be revisited (each save of that step clears it). */
  items: EditableStep[];
  requestedAt: string | Date;
  by?: string | null;
  resolvedAt?: string | Date | null;
}

/** The open change request on a row, or null. */
export const openChanges = (raw: unknown): OnboardingChanges | null => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const c = raw as Record<string, any>;
  if (c.resolvedAt) return null;
  const message = typeof c.message === "string" ? c.message : "";
  const items = Array.isArray(c.items) ? (c.items.filter(isEditableStep) as EditableStep[]) : [];
  if (!message && !items.length) return null;
  return { message, items, requestedAt: c.requestedAt ?? null, by: c.by ?? null, resolvedAt: null };
};

/** Change request after the seller saved one step (that item is cleared). */
export const clearChangeItem = (raw: unknown, step: EditableStep): OnboardingChanges | null => {
  const open = openChanges(raw);
  if (!open) return (raw as OnboardingChanges) ?? null;
  return { ...open, items: open.items.filter((i) => i !== step) };
};

/* ---------------- state ---------------- */

export interface OnboardingProfileLike {
  businessName?: string | null;
  contactName?: string | null;
  city?: string | null;
  marketArea?: string | null;
  country?: string | null;
  description?: string | null;
  website?: string | null;
  whatsappNumber?: string | null;
  phoneE164?: string | null;
  verificationStatus?: string | null;
  rejectionReason?: string | null;
  verticals?: readonly string[] | null;
  requestedVerticals?: readonly string[] | null;
  termsAcceptedAt?: string | Date | null;
  termsVersion?: string | null;
  lineTerms?: readonly LineTermsRecord[] | null;
  onboardingStep?: string | null;
  onboardingSubmittedAt?: string | Date | null;
  onboardingUpdatedAt?: string | Date | null;
  onboardingAnswers?: unknown;
  onboardingChanges?: unknown;
  onboardingReminders?: number | null;
  createdAt?: string | Date | null;
}
export interface OnboardingUserLike {
  phone?: string | null;
  name?: string | null;
}
export interface OnboardingExtras {
  documents?: readonly DocLike[] | null;
  /** Items per line (any status). STONE counts stone + furniture; SERVICES = provider profile + portfolio. */
  listingCounts?: Partial<Record<Vertical, number>> | null;
}

export interface OnboardingStepState {
  key: OnboardingStepKey;
  label: string;
  status: StepStatus;
  missing: string[];
}
export interface FirstListingCard {
  line: Vertical;
  title: string;
  href: string;
  label: string;
  done: boolean;
}
export interface OnboardingState {
  steps: OnboardingStepState[];
  percent: number;
  current: OnboardingStepKey | null;
  nextHref: string;
  submitted: boolean;
  canSubmit: boolean;
  complete: boolean;
  legacy: boolean;
  /** Lines the seller declared (that still apply to the country + flags). */
  declared: Vertical[];
  /** Terms lines (Machinery / Blocks / Services) among the declared ones. */
  termsLines: TermsLine[];
  changes: OnboardingChanges | null;
  /** After verification: one card per approved line ("Create your first …"). */
  firstListings: FirstListingCard[];
}

/** A row created before the wizard (old form, concierge, seeds) — never forced through it. */
export const isLegacyProfile = (p: OnboardingProfileLike | null | undefined): boolean =>
  !!p && (p.onboardingStep === null || p.onboardingStep === undefined || p.onboardingStep === "");

const blank = (s: unknown) => typeof s !== "string" || !s.trim();

/** Missing business fields (labels). Market / area is required in Pakistan only. */
export const businessMissing = (p: OnboardingProfileLike | null | undefined): string[] => {
  if (!p) return ["Business details"];
  const out: string[] = [];
  if (blank(p.businessName)) out.push("Business name");
  if (blank(p.contactName)) out.push("Contact person");
  if (blank(p.city)) out.push("City");
  if ((p.country ?? "PK").toUpperCase() === "PK" && blank(p.marketArea)) out.push("Market / area");
  if (blank(p.phoneE164) && blank(p.whatsappNumber)) out.push("Phone / WhatsApp");
  return out;
};

/** Declared lines that still apply (wizard rows: empty = not chosen yet; legacy rows: empty = Stone). */
export const declaredLines = (p: OnboardingProfileLike | null | undefined, flags: LineFlags): Vertical[] => {
  if (!p) return [];
  const allowed = declarableLines(p.country, flags);
  return normalizeVerticals(p.requestedVerticals ?? [], isLegacyProfile(p)).filter((l) => allowed.includes(l));
};

export const linesMissing = (p: OnboardingProfileLike | null | undefined, flags: LineFlags): string[] => {
  const declared = declaredLines(p, flags);
  if (!declared.length) return ["Choose what you sell"];
  const answers = answersOf(p?.onboardingAnswers);
  const out: string[] = [];
  for (const l of declared) for (const m of missingAnswers(l, answers[l])) out.push(`${ONBOARDING_LINES[l].title.split(" — ")[0]}: ${m}`);
  return out;
};

export const termsMissing = (p: OnboardingProfileLike | null | undefined, flags: LineFlags): string[] => {
  if (!p) return [SELLER_TERMS.title];
  const out: string[] = [];
  if (!p.termsAcceptedAt || p.termsVersion !== SELLER_TERMS.version) out.push(`${SELLER_TERMS.title} (v${SELLER_TERMS.version})`);
  for (const l of declaredLines(p, flags))
    if (isTermsLine(l) && !lineTermsCurrent(p.lineTerms as LineTermsRecord[], l)) out.push(`${LINE_TERMS[l].title} (v${LINE_TERMS[l].version})`);
  return out;
};

export const STEP_PATH = (step: OnboardingStepKey) => `/onboarding?step=${step}`;

export const onboardingState = (
  profile: OnboardingProfileLike | null | undefined,
  user: OnboardingUserLike | null | undefined,
  flags: LineFlags,
  extras: OnboardingExtras = {},
): OnboardingState => {
  const p = profile ?? null;
  const legacy = isLegacyProfile(p);
  const status = p?.verificationStatus ?? "pending";
  const verified = !!p && status === "verified";
  const rejected = !!p && status === "rejected";
  const vouched = verified || legacy; // the team already has (or had) this seller's details
  const changes = verified ? null : openChanges(p?.onboardingChanges);
  const flagged = new Set<string>(changes?.items ?? []);
  const declared = declaredLines(p, flags);
  const submitted = verified || legacy || rejected || !!p?.onboardingSubmittedAt;

  const flaggedNote = "StoneMarket asked for changes here";
  const missing: Record<OnboardingStepKey, string[]> = {
    account: blank(user?.phone) ? ["Phone number"] : [],
    business: vouched ? [] : [...businessMissing(p), ...(flagged.has("business") ? [flaggedNote] : [])],
    lines: vouched ? [] : [...linesMissing(p, flags), ...(flagged.has("lines") ? [flaggedNote] : [])],
    documents: vouched ? [] : [...documentsMissing(p?.country, extras.documents), ...(flagged.has("documents") ? [flaggedNote] : [])],
    terms: vouched ? [] : [...termsMissing(p, flags), ...(flagged.has("terms") ? [flaggedNote] : [])],
    review: verified ? [] : rejected ? [p?.rejectionReason?.trim() || "Not approved"] : submitted ? ["Waiting for StoneMarket to review"] : ["Submit for review"],
    first_listing: [],
  };

  // First listing per approved line (only once verified).
  const approved = verified ? normalizeVerticals(p?.verticals ?? [], true).filter((l) => declarableLines(p?.country, flags).includes(l)) : [];
  const counts = extras.listingCounts ?? {};
  const firstListings: FirstListingCard[] = approved.map((l) => ({
    line: l,
    title: ONBOARDING_LINES[l].title,
    href: ONBOARDING_LINES[l].firstListing.href,
    label: ONBOARDING_LINES[l].firstListing.label,
    done: (counts[l] ?? 0) > 0,
  }));
  const anyListing = firstListings.some((c) => c.done);
  const firstListingDone = verified && (legacy || anyListing);
  if (!verified) missing.first_listing = ["Available once your account is verified"];
  else if (!firstListingDone) missing.first_listing = ["Create your first listing"];

  const steps: OnboardingStepState[] = [];
  let current: OnboardingStepKey | null = null;
  for (const key of ONBOARDING_STEPS) {
    let s: StepStatus;
    const done =
      key === "review" ? verified : key === "first_listing" ? firstListingDone : missing[key].length === 0;
    if (done) s = "done";
    else if (key === "review" && rejected) s = "blocked";
    else if (key === "first_listing" && !verified) s = "blocked";
    else if (!current) {
      s = "current";
      current = key;
    } else s = "todo";
    steps.push({ key, label: ONBOARDING_STEP_LABELS[key], status: s, missing: done ? [] : missing[key] });
  }
  const doneCount = steps.filter((s) => s.status === "done").length;
  const percent = Math.round((doneCount / steps.length) * 100);
  const complete = verified && firstListingDone;
  const fillable = (["business", "lines", "documents", "terms"] as const).every((k) => missing[k].length === 0);
  const canSubmit = !!p && !submitted && fillable;

  let nextHref = "/dashboard";
  if (!complete) {
    if (current === "first_listing") nextHref = firstListings.find((c) => !c.done)?.href ?? "/dashboard";
    else if (current && current !== "account") nextHref = STEP_PATH(current);
    else nextHref = "/onboarding";
  }

  return {
    steps,
    percent,
    current,
    nextHref,
    submitted,
    canSubmit,
    complete,
    legacy,
    declared,
    termsLines: declared.filter(isTermsLine),
    changes,
    firstListings,
  };
};

/* ---------------- admin queue + reminders ---------------- */

export const HOUR_MS = 60 * 60 * 1000;
export const STALLED_AFTER_MS = 72 * HOUR_MS;
/** Reminder 1 after 24 h idle, reminder 2 after 72 h idle; never more than two. */
export const REMINDER_AFTER_MS: readonly number[] = [24 * HOUR_MS, 72 * HOUR_MS];

const ms = (d: unknown): number => {
  if (!d) return 0;
  const t = new Date(d as any).getTime();
  return Number.isFinite(t) ? t : 0;
};
/** Last wizard activity (a save), else the row's creation. */
export const lastActivityAt = (p: OnboardingProfileLike): number => Math.max(ms(p.onboardingUpdatedAt), ms(p.createdAt));

export type QueueStatus = "submitted" | "in_progress" | "stalled" | "rejected" | "verified";
export const QUEUE_FILTERS = ["submitted", "in_progress", "stalled", "all"] as const;
export type QueueFilter = (typeof QUEUE_FILTERS)[number];

export const queueStatusOf = (p: OnboardingProfileLike, now = Date.now()): QueueStatus => {
  if (p.verificationStatus === "verified") return "verified";
  if (p.verificationStatus === "rejected") return "rejected";
  if (isLegacyProfile(p) || p.onboardingSubmittedAt) return "submitted";
  return now - lastActivityAt(p) >= STALLED_AFTER_MS ? "stalled" : "in_progress";
};
export const queueMatches = (s: QueueStatus, filter: QueueFilter): boolean =>
  filter === "all" ? s !== "verified" : filter === "in_progress" ? s === "in_progress" || s === "stalled" : s === filter;

/** When the application was submitted (legacy rows: their creation). */
export const submittedAtOf = (p: OnboardingProfileLike): number | null =>
  p.onboardingSubmittedAt ? ms(p.onboardingSubmittedAt) : isLegacyProfile(p) ? ms(p.createdAt) || null : null;

/** Which reminder (1 or 2) is due on an unsubmitted wizard row, or null. Idempotent with the stored counter. */
export const reminderDue = (p: OnboardingProfileLike | null | undefined, now = Date.now()): 1 | 2 | null => {
  if (!p || isLegacyProfile(p) || p.verificationStatus !== "pending" || p.onboardingSubmittedAt) return null;
  const sent = Math.max(0, Number(p.onboardingReminders ?? 0) || 0);
  if (sent >= REMINDER_AFTER_MS.length) return null;
  return now - lastActivityAt(p) >= REMINDER_AFTER_MS[sent] ? ((sent + 1) as 1 | 2) : null;
};
