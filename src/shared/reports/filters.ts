/* eslint-disable */
// @generated — synced from the web repo (pakages/reports/filters.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Reports (Chunk 8) — the filter model, PURE. Shared by the API
 * (apps/api/src/modules/reports), the admin console and the seller app.
 * Tested in reports.test.ts:
 *   npx ts-node -T -P prisma/tsconfig.json pakages/reports/reports.test.ts
 *
 * The URL is the source of truth: `parseReportQuery(report, query)` reads a
 * query string (or Express `req.query`, or URLSearchParams) into
 * `ReportFilters`; `filtersToQuery(filters)` writes it back (defaults
 * omitted), so a copied link reopens the same report. Days are Pakistan days
 * (Asia/Karachi, UTC+5, no DST): `from` / `to` are inclusive YYYY-MM-DD.
 *
 * Filters that do not apply to a report are ignored (a link shared from
 * another tab still opens); malformed values are reported in `problems`
 * (the API answers 400 with them, the UI drops them).
 */

/* ---------------- Pakistan days ---------------- */

export const PK_OFFSET_MS = 5 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;
/** Longest range a report may cover (two years + a leap day). */
export const MAX_RANGE_DAYS = 731;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number) => String(n).padStart(2, "0");

/** Pakistan calendar date (YYYY-MM-DD) of an instant. */
export const pkDate = (d: Date | number | string): string => {
  const t = new Date(d).getTime() + PK_OFFSET_MS;
  const x = new Date(t);
  return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`;
};

/** "2026-12-10 14:05" in Pakistan time (CSV / tables); "" for no date. */
export const pkDateTime = (d: Date | number | string | null | undefined): string => {
  if (d === null || d === undefined || d === "") return "";
  const t = new Date(d).getTime();
  if (!Number.isFinite(t)) return "";
  const x = new Date(t + PK_OFFSET_MS);
  return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())} ${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`;
};

/** Instant at which a Pakistan day starts (00:00 PKT = 19:00 UTC the day before). */
export const pkDayStart = (day: string): Date => new Date(Date.parse(`${day}T00:00:00.000Z`) - PK_OFFSET_MS);

export const isDay = (v: unknown): v is string => typeof v === "string" && DATE_RE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00.000Z`)) && new Date(`${v}T00:00:00.000Z`).toISOString().slice(0, 10) === v;

/** Whole days since 1970-01-01 of a YYYY-MM-DD. */
export const epochDay = (day: string): number => Math.round(Date.parse(`${day}T00:00:00.000Z`) / DAY_MS);
export const dayFromEpoch = (n: number): string => new Date(n * DAY_MS).toISOString().slice(0, 10);
export const addDays = (day: string, n: number): string => dayFromEpoch(epochDay(day) + n);
/** Inclusive day count of a range. */
export const daysBetween = (from: string, to: string): number => epochDay(to) - epochDay(from) + 1;

/* ---------------- vocabulary ---------------- */

export const REPORT_VERTICALS = ["stone", "furniture", "machinery", "blocks", "services", "supplies"] as const;
export type ReportVertical = (typeof REPORT_VERTICALS)[number];
export const VERTICAL_LABELS: Record<ReportVertical, string> = {
  stone: "Stone",
  furniture: "Furniture & decor",
  machinery: "Machinery",
  blocks: "Blocks",
  services: "Services",
  supplies: "Supplies",
};

export const DATE_PRESETS = ["today", "7d", "30d", "90d", "this_month", "last_month", "this_year", "custom"] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];
export const PRESET_LABELS: Record<DatePreset, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  this_month: "This month",
  last_month: "Last month",
  this_year: "This year",
  custom: "Custom range",
};
export const DEFAULT_PRESET: DatePreset = "30d";

export const TIME_GROUPS = ["day", "week", "month"] as const;
export type TimeGroup = (typeof TIME_GROUPS)[number];
export const GROUP_BYS = ["day", "week", "month", "vertical", "category", "city", "country", "seller", "status", "source", "channel", "provider", "event", "listing"] as const;
export type GroupBy = (typeof GROUP_BYS)[number];
export const GROUP_LABELS: Record<GroupBy, string> = {
  day: "Day",
  week: "Week",
  month: "Month",
  vertical: "Vertical",
  category: "Category",
  city: "City",
  country: "Country",
  seller: "Seller",
  status: "Status",
  source: "Source",
  channel: "Channel",
  provider: "Provider",
  event: "Event",
  listing: "Listing",
};
export const isTimeGroup = (g: string): g is TimeGroup => (TIME_GROUPS as readonly string[]).includes(g);

/** Lead stage — one ladder over every vertical's own pipeline (see models.ts). */
export const LEAD_STAGES = ["new", "working", "quoted", "won", "lost", "closed"] as const;
export const LEAD_SOURCES = ["signed_in", "guest"] as const;
export const LISTING_STATES = ["live", "pending", "draft", "rejected", "archived", "sold"] as const;
export const SELLER_STATES = ["no_profile", "in_progress", "submitted", "verified", "rejected"] as const;
export const ORDER_STATUSES = [
  // stone + furniture orders
  "new", "confirmed", "advance_received", "sent_to_seller", "in_delivery", "delivered", "settled", "cancelled", "disputed",
  // services bookings (new / confirmed / advance_received / settled / cancelled / disputed shared)
  "quoted", "assigned", "in_progress", "completed",
] as const;
export const MESSAGE_STATUSES = ["sent", "failed", "skipped"] as const;
export const MESSAGE_CHANNELS = ["sms", "email"] as const;

export const STATUS_LABELS: Record<string, string> = {
  working: "Working",
  signed_in: "Signed-in buyer",
  guest: "Guest (name + phone)",
  live: "Live",
  pending: "Pending review",
  no_profile: "No profile yet",
  in_progress: "In progress",
  submitted: "Submitted",
};

/* ---------------- per-report definition ---------------- */

export type ReportKey = "leads" | "listings" | "sellers" | "orders" | "messaging" | "search" | "mine";
export const ADMIN_REPORTS = ["leads", "listings", "sellers", "orders", "messaging", "search"] as const;
export type AdminReportKey = (typeof ADMIN_REPORTS)[number];

export type FilterKey =
  | "vertical" | "node" | "city" | "country" | "seller" | "listing" | "status" | "source"
  | "channel" | "provider" | "event" | "q";

export interface ReportColumn {
  key: string;
  label: string;
  type?: "text" | "number" | "date" | "money" | "percent" | "duration";
  sortable?: boolean;
}

export interface ReportDef {
  key: ReportKey;
  label: string;
  description: string;
  filters: readonly FilterKey[];
  groupBys: readonly GroupBy[];
  /** Series metrics (first = default). */
  metrics: readonly { key: string; label: string }[];
  /** Allowed status values (empty = any string, validated by the API). */
  statuses: readonly string[];
  sources: readonly string[];
  verticals: readonly ReportVertical[];
  columns: readonly ReportColumn[];
  defaultSort: string;
}

const TIME_AND = (...rest: GroupBy[]): GroupBy[] => ["day", "week", "month", ...rest];

export const REPORTS: Record<ReportKey, ReportDef> = {
  leads: {
    key: "leads",
    label: "Leads",
    description: "Inquiries, RFQs and service bookings of every vertical — no buyer details.",
    filters: ["vertical", "node", "city", "country", "seller", "status", "source", "q"],
    groupBys: TIME_AND("vertical", "category", "city", "country", "seller", "status", "source"),
    metrics: [
      { key: "leads", label: "Leads" },
      { key: "won", label: "Won / converted" },
      { key: "quoted", label: "Quotes recorded" },
    ],
    statuses: LEAD_STAGES,
    sources: LEAD_SOURCES,
    verticals: REPORT_VERTICALS,
    columns: [
      { key: "ref", label: "Ref", sortable: true },
      { key: "date", label: "Date", type: "date", sortable: true },
      { key: "vertical", label: "Vertical", sortable: true },
      { key: "category", label: "Category", sortable: true },
      { key: "city", label: "City", sortable: true },
      { key: "status", label: "Status", sortable: true },
      { key: "stage", label: "Stage", sortable: true },
      { key: "source", label: "Source", sortable: true },
      { key: "seller", label: "Seller", sortable: true },
      { key: "listingRef", label: "Listing ref", sortable: true },
      { key: "quote", label: "Quote", sortable: true },
      { key: "firstResponseHours", label: "First response (h)", type: "number", sortable: true },
    ],
    defaultSort: "date",
  },
  listings: {
    key: "listings",
    label: "Listings",
    description: "Stock by status, approvals, and views · clicks · shares · inquiries in the period.",
    filters: ["vertical", "node", "city", "country", "seller", "status", "q"],
    groupBys: TIME_AND("vertical", "category", "city", "country", "seller", "status"),
    metrics: [
      { key: "views", label: "Views" },
      { key: "inquiries", label: "Inquiries" },
      { key: "clicks", label: "Clicks" },
      { key: "shares", label: "Shares" },
      { key: "new", label: "New listings" },
    ],
    statuses: LISTING_STATES,
    sources: [],
    verticals: REPORT_VERTICALS,
    columns: [
      { key: "ref", label: "Ref", sortable: true },
      { key: "title", label: "Title", sortable: true },
      { key: "vertical", label: "Vertical", sortable: true },
      { key: "category", label: "Category", sortable: true },
      { key: "city", label: "City", sortable: true },
      { key: "seller", label: "Seller", sortable: true },
      { key: "status", label: "Status", sortable: true },
      { key: "created", label: "Created", type: "date", sortable: true },
      { key: "approved", label: "Approved", type: "date", sortable: true },
      { key: "views", label: "Views", type: "number", sortable: true },
      { key: "clicks", label: "Clicks", type: "number", sortable: true },
      { key: "shares", label: "Shares", type: "number", sortable: true },
      { key: "inquiries", label: "Inquiries", type: "number", sortable: true },
      { key: "per100", label: "Inq / 100 views", type: "number", sortable: true },
    ],
    defaultSort: "views",
  },
  sellers: {
    key: "sellers",
    label: "Sellers",
    description: "Sign-ups, the onboarding funnel, verification and active sellers.",
    filters: ["vertical", "city", "country", "status", "q"],
    groupBys: TIME_AND("city", "country", "status"),
    metrics: [
      { key: "signups", label: "Sign-ups" },
      { key: "submitted", label: "Applications submitted" },
      { key: "verified", label: "Verified" },
    ],
    statuses: SELLER_STATES,
    sources: [],
    // seller LINES (furniture rides on the Stone line, so it is not a filter here)
    verticals: ["stone", "machinery", "blocks", "services", "supplies"],
    columns: [
      { key: "seller", label: "Seller", sortable: true },
      { key: "country", label: "Country", sortable: true },
      { key: "city", label: "City", sortable: true },
      { key: "lines", label: "Lines (approved)", sortable: false },
      { key: "requested", label: "Lines requested", sortable: false },
      { key: "status", label: "Status", sortable: true },
      { key: "onboarding", label: "Onboarding %", type: "number", sortable: true },
      { key: "joined", label: "Joined", type: "date", sortable: true },
      { key: "verified", label: "Verified", type: "date", sortable: true },
      { key: "liveListings", label: "Live listings", type: "number", sortable: true },
      { key: "leads", label: "Leads (period)", type: "number", sortable: true },
    ],
    defaultSort: "joined",
  },
  orders: {
    key: "orders",
    label: "Orders & bookings",
    description: "Stone and furniture orders and services bookings — amounts in their own currency (PKR).",
    filters: ["vertical", "city", "country", "seller", "status", "q"],
    groupBys: TIME_AND("vertical", "city", "country", "seller", "status"),
    metrics: [
      { key: "count", label: "Orders + bookings" },
      { key: "value", label: "Value" },
    ],
    statuses: ORDER_STATUSES,
    sources: [],
    verticals: ["stone", "furniture", "services"],
    columns: [
      { key: "ref", label: "Ref", sortable: true },
      { key: "date", label: "Date", type: "date", sortable: true },
      { key: "vertical", label: "Vertical", sortable: true },
      { key: "city", label: "City", sortable: true },
      { key: "seller", label: "Seller / provider", sortable: true },
      { key: "status", label: "Status", sortable: true },
      { key: "currency", label: "Currency", sortable: true },
      { key: "value", label: "Value", type: "money", sortable: true },
      { key: "advance", label: "Advance", type: "money", sortable: true },
      { key: "commission", label: "Commission / fee", type: "money", sortable: true },
    ],
    defaultSort: "date",
  },
  messaging: {
    key: "messaging",
    label: "Messaging",
    description: "SMS and email delivery attempts (the delivery log, aggregated — no recipients).",
    filters: ["channel", "provider", "status", "event", "q"],
    groupBys: TIME_AND("channel", "provider", "status", "event"),
    metrics: [
      { key: "messages", label: "Messages" },
      { key: "failed", label: "Failed" },
    ],
    statuses: MESSAGE_STATUSES,
    sources: [],
    verticals: [],
    columns: [
      { key: "event", label: "Event", sortable: true },
      { key: "channel", label: "Channel", sortable: true },
      { key: "provider", label: "Provider", sortable: true },
      { key: "messages", label: "Messages", type: "number", sortable: true },
      { key: "sent", label: "Sent", type: "number", sortable: true },
      { key: "failed", label: "Failed", type: "number", sortable: true },
      { key: "skipped", label: "Skipped", type: "number", sortable: true },
      { key: "failureRate", label: "Failure rate", type: "percent", sortable: true },
      { key: "lastError", label: "Last error", sortable: false },
    ],
    defaultSort: "messages",
  },
  search: {
    key: "search",
    label: "Search & traffic",
    description: "Buyer searches (terms, zero results) and where tracked visits come from.",
    filters: ["city", "q"],
    groupBys: TIME_AND(),
    metrics: [
      { key: "searches", label: "Searches" },
      { key: "zero", label: "Zero-result searches" },
    ],
    statuses: [],
    sources: [],
    verticals: [],
    columns: [
      { key: "term", label: "Term", sortable: true },
      { key: "searches", label: "Searches", type: "number", sortable: true },
      { key: "zero", label: "Zero results", type: "number", sortable: true },
      { key: "avgResults", label: "Avg results", type: "number", sortable: true },
      { key: "last", label: "Last searched", type: "date", sortable: true },
    ],
    defaultSort: "searches",
  },
  mine: {
    key: "mine",
    label: "Listing performance",
    description: "Views, clicks, shares and inquiries on your own listings.",
    filters: ["vertical", "listing"],
    groupBys: TIME_AND("vertical", "listing"),
    metrics: [
      { key: "views", label: "Views" },
      { key: "inquiries", label: "Inquiries" },
      { key: "clicks", label: "Clicks" },
      { key: "shares", label: "Shares" },
    ],
    statuses: [],
    sources: [],
    verticals: REPORT_VERTICALS,
    columns: [
      { key: "ref", label: "Ref", sortable: true },
      { key: "title", label: "Listing", sortable: true },
      { key: "vertical", label: "Section", sortable: true },
      { key: "status", label: "Status", sortable: true },
      { key: "views", label: "Views", type: "number", sortable: true },
      { key: "clicks", label: "Clicks", type: "number", sortable: true },
      { key: "shares", label: "Shares", type: "number", sortable: true },
      { key: "inquiries", label: "Inquiries", type: "number", sortable: true },
      { key: "per100", label: "Inquiries / 100 views", type: "number", sortable: true },
    ],
    defaultSort: "views",
  },
};

export const isReportKey = (v: unknown): v is ReportKey => typeof v === "string" && Object.prototype.hasOwnProperty.call(REPORTS, v);

/* ---------------- filters ---------------- */

export interface ReportFilters {
  report: ReportKey;
  preset: DatePreset;
  /** Inclusive Pakistan days. */
  from: string;
  to: string;
  compare: boolean;
  vertical: ReportVertical[];
  node: string | null;
  city: string[];
  country: string[];
  seller: string | null;
  listing: string | null;
  status: string[];
  source: string[];
  channel: string[];
  provider: string[];
  event: string[];
  q: string;
  groupBy: GroupBy;
  metric: string;
  sort: string;
  dir: "asc" | "desc";
  page: number;
}

export type QueryInput = string | URLSearchParams | Record<string, unknown> | null | undefined;

/** Reads every value of a key: repeated keys and comma lists both work. */
const reader = (input: QueryInput) => {
  const map = new Map<string, string[]>();
  const add = (k: string, v: unknown) => {
    if (v === undefined || v === null) return;
    const list = Array.isArray(v) ? v : [v];
    for (const item of list) {
      if (typeof item !== "string" && typeof item !== "number" && typeof item !== "boolean") continue;
      const prev = map.get(k) ?? [];
      prev.push(String(item));
      map.set(k, prev);
    }
  };
  if (typeof input === "string") {
    new URLSearchParams(input.startsWith("?") ? input.slice(1) : input).forEach((v, k) => add(k, v));
  } else if (input instanceof URLSearchParams) {
    input.forEach((v, k) => add(k, v));
  } else if (input && typeof input === "object") {
    for (const [k, v] of Object.entries(input)) add(k, v);
  }
  return {
    one: (k: string): string | undefined => {
      const v = map.get(k);
      return v && v.length ? v[v.length - 1].trim() : undefined;
    },
    many: (k: string): string[] => {
      const out: string[] = [];
      for (const v of map.get(k) ?? []) for (const part of v.split(",")) if (part.trim()) out.push(part.trim());
      return [...new Set(out)];
    },
  };
};

/** Date range of a preset, relative to `today` (a Pakistan day). */
export const presetRange = (preset: Exclude<DatePreset, "custom">, today: string): { from: string; to: string } => {
  const [y, m] = today.split("-").map(Number);
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "7d":
      return { from: addDays(today, -6), to: today };
    case "30d":
      return { from: addDays(today, -29), to: today };
    case "90d":
      return { from: addDays(today, -89), to: today };
    case "this_month":
      return { from: `${y}-${pad(m)}-01`, to: today };
    case "last_month": {
      const first = `${y}-${pad(m)}-01`;
      const lastPrev = addDays(first, -1);
      return { from: `${lastPrev.slice(0, 7)}-01`, to: lastPrev };
    }
    case "this_year":
      return { from: `${y}-01-01`, to: today };
  }
};

/** Series bucket that suits a range: days up to ~6 weeks, weeks up to ~6 months, then months. */
export const defaultGroupBy = (days: number): TimeGroup => (days <= 45 ? "day" : days <= 200 ? "week" : "month");

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const NODE_KEY = /^[a-z0-9_]{1,60}$/;
const COUNTRY = /^[A-Za-z]{2}$/;

export interface ParsedFilters {
  filters: ReportFilters;
  problems: string[];
}

export const parseReportQuery = (report: ReportKey, input: QueryInput, now: Date = new Date()): ParsedFilters => {
  const def = REPORTS[report];
  const r = reader(input);
  const problems: string[] = [];
  const allows = (k: FilterKey) => def.filters.includes(k);
  const today = pkDate(now);

  // ---- dates ----
  const rawPreset = r.one("preset");
  const rawFrom = r.one("from");
  const rawTo = r.one("to");
  let preset: DatePreset = DEFAULT_PRESET;
  if (rawPreset) {
    if ((DATE_PRESETS as readonly string[]).includes(rawPreset)) preset = rawPreset as DatePreset;
    else problems.push(`preset must be one of ${DATE_PRESETS.join(", ")}`);
  } else if (rawFrom || rawTo) preset = "custom";

  let from: string;
  let to: string;
  if (preset === "custom") {
    const f = rawFrom && isDay(rawFrom) ? rawFrom : undefined;
    const t = rawTo && isDay(rawTo) ? rawTo : undefined;
    if (rawFrom && !f) problems.push("from must be a date (YYYY-MM-DD)");
    if (rawTo && !t) problems.push("to must be a date (YYYY-MM-DD)");
    to = t ?? today;
    from = f ?? addDays(to, -29);
    if (to > today) to = today;
    if (from > to) {
      problems.push("from must be on or before to");
      from = to;
    }
    if (daysBetween(from, to) > MAX_RANGE_DAYS) {
      problems.push(`a report covers at most ${MAX_RANGE_DAYS} days`);
      from = addDays(to, -(MAX_RANGE_DAYS - 1));
    }
  } else {
    ({ from, to } = presetRange(preset, today));
  }
  const days = daysBetween(from, to);

  const rawCompare = r.one("compare");
  const compare = rawCompare === undefined ? true : !["0", "false", "off", "no"].includes(rawCompare.toLowerCase());

  // ---- dimension filters ----
  const vertical: ReportVertical[] = [];
  if (allows("vertical"))
    for (const v of r.many("vertical")) {
      const norm = v === "import" ? "blocks" : v;
      if ((def.verticals as readonly string[]).includes(norm)) vertical.push(norm as ReportVertical);
      else problems.push(`vertical "${v}" is not part of this report`);
    }

  let node: string | null = null;
  if (allows("node")) {
    const n = r.one("node");
    if (n) {
      if (NODE_KEY.test(n)) node = n;
      else problems.push("node must be a catalogue node key");
    }
  }

  const city = allows("city") ? r.many("city").map((c) => c.slice(0, 60)).slice(0, 20) : [];
  const country: string[] = [];
  if (allows("country"))
    for (const c of r.many("country")) {
      if (COUNTRY.test(c)) country.push(c.toUpperCase());
      else problems.push("country must be an ISO-2 code");
    }

  const idParam = (k: "seller" | "listing"): string | null => {
    if (!allows(k)) return null;
    const v = r.one(k);
    if (!v) return null;
    if (OBJECT_ID.test(v)) return v.toLowerCase();
    problems.push(`${k} must be an id`);
    return null;
  };
  const seller = idParam("seller");
  const listing = idParam("listing");

  const enumList = (k: "status" | "source", allowed: readonly string[]): string[] => {
    if (!allows(k)) return [];
    const out: string[] = [];
    for (const v of r.many(k)) {
      if (!allowed.length || allowed.includes(v)) out.push(v);
      else problems.push(`${k} "${v}" is not one of ${allowed.join(", ")}`);
    }
    return out;
  };
  const status = enumList("status", def.statuses);
  const source = enumList("source", def.sources);

  const textList = (k: "channel" | "provider" | "event", allowed?: readonly string[]): string[] => {
    if (!allows(k)) return [];
    const out: string[] = [];
    for (const v of r.many(k)) {
      if (allowed && !allowed.includes(v)) problems.push(`${k} "${v}" is not one of ${allowed.join(", ")}`);
      else if (/^[a-z0-9_.-]{1,60}$/i.test(v)) out.push(v);
      else problems.push(`${k} has an invalid value`);
    }
    return out;
  };
  const channel = textList("channel", MESSAGE_CHANNELS);
  const provider = textList("provider");
  const event = textList("event");

  const q = allows("q") ? (r.one("q") ?? "").slice(0, 100) : "";

  // ---- presentation ----
  const fallbackGroup = defaultGroupBy(days);
  let groupBy: GroupBy = def.groupBys.includes(fallbackGroup) ? fallbackGroup : def.groupBys[0];
  const rawGroup = r.one("groupBy");
  if (rawGroup) {
    if ((def.groupBys as readonly string[]).includes(rawGroup)) groupBy = rawGroup as GroupBy;
    else problems.push(`groupBy must be one of ${def.groupBys.join(", ")}`);
  }

  let metric = def.metrics[0].key;
  const rawMetric = r.one("metric");
  if (rawMetric) {
    if (def.metrics.some((m) => m.key === rawMetric)) metric = rawMetric;
    else problems.push(`metric must be one of ${def.metrics.map((m) => m.key).join(", ")}`);
  }

  let sort = def.defaultSort;
  const rawSort = r.one("sort");
  if (rawSort) {
    if (def.columns.some((c) => c.key === rawSort && c.sortable)) sort = rawSort;
    else problems.push("sort must be a sortable column");
  }
  const rawDir = r.one("dir");
  let dir: "asc" | "desc" = "desc";
  if (rawDir) {
    if (rawDir === "asc" || rawDir === "desc") dir = rawDir;
    else problems.push("dir must be asc or desc");
  }

  let page = 1;
  const rawPage = r.one("page");
  if (rawPage) {
    const n = Number(rawPage);
    if (Number.isInteger(n) && n >= 1 && n <= 10_000) page = n;
    else problems.push("page must be a whole number from 1");
  }

  return {
    filters: { report, preset, from, to, compare, vertical, node, city, country, seller, listing, status, source, channel, provider, event, q, groupBy, metric, sort, dir, page },
    problems,
  };
};

/** Filters → query string (no leading "?"), defaults omitted. `parseReportQuery` reads it back to the same filters. */
export const filtersToQuery = (f: ReportFilters): string => {
  const def = REPORTS[f.report];
  const p = new URLSearchParams();
  if (f.preset === "custom") {
    p.set("from", f.from);
    p.set("to", f.to);
  } else if (f.preset !== DEFAULT_PRESET) p.set("preset", f.preset);
  if (!f.compare) p.set("compare", "0");
  const list = (k: string, v: readonly string[]) => {
    if (v.length) p.set(k, v.join(","));
  };
  list("vertical", f.vertical);
  if (f.node) p.set("node", f.node);
  list("city", f.city);
  list("country", f.country);
  if (f.seller) p.set("seller", f.seller);
  if (f.listing) p.set("listing", f.listing);
  list("status", f.status);
  list("source", f.source);
  list("channel", f.channel);
  list("provider", f.provider);
  list("event", f.event);
  if (f.q) p.set("q", f.q);
  const fallbackGroup = defaultGroupBy(daysBetween(f.from, f.to));
  const defaultGroup = def.groupBys.includes(fallbackGroup) ? fallbackGroup : def.groupBys[0];
  if (f.groupBy !== defaultGroup) p.set("groupBy", f.groupBy);
  if (f.metric !== def.metrics[0].key) p.set("metric", f.metric);
  if (f.sort !== def.defaultSort) p.set("sort", f.sort);
  if (f.dir !== "desc") p.set("dir", f.dir);
  if (f.page !== 1) p.set("page", String(f.page));
  return p.toString();
};

/* ---------------- range ---------------- */

export interface ReportRange {
  from: string;
  to: string;
  days: number;
  /** Instants: start inclusive, end exclusive. */
  start: Date;
  end: Date;
  /** The previous period of equal length, right before `from`. */
  prevFrom: string;
  prevTo: string;
  prevStart: Date;
  prevEnd: Date;
}

export const rangeOf = (f: Pick<ReportFilters, "from" | "to">): ReportRange => {
  const days = daysBetween(f.from, f.to);
  const prevTo = addDays(f.from, -1);
  const prevFrom = addDays(f.from, -days);
  return {
    from: f.from,
    to: f.to,
    days,
    start: pkDayStart(f.from),
    end: pkDayStart(addDays(f.to, 1)),
    prevFrom,
    prevTo,
    prevStart: pkDayStart(prevFrom),
    prevEnd: pkDayStart(f.from),
  };
};

/* ---------------- summaries ---------------- */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "10 Dec 2026". */
export const dayLabel = (day: string): string => {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

/** Names of the filters that differ from the defaults (for the export audit event — names only, never values). */
export const filterFieldNames = (f: ReportFilters): string[] => {
  const q = new URLSearchParams(filtersToQuery({ ...f, page: 1, sort: REPORTS[f.report].defaultSort, dir: "desc" }));
  return [...new Set([...q.keys()])];
};

/** One line for the top of a CSV: report, dates, every filter in words. */
export const filterSummary = (f: ReportFilters, labels: { node?: string; seller?: string; listing?: string } = {}): string => {
  const def = REPORTS[f.report];
  const parts = [`StoneMarket ${def.label} report`, `${dayLabel(f.from)} – ${dayLabel(f.to)} (Pakistan time)`];
  if (f.preset !== "custom") parts.push(PRESET_LABELS[f.preset]);
  if (f.vertical.length) parts.push(`vertical: ${f.vertical.map((v) => VERTICAL_LABELS[v]).join(", ")}`);
  if (f.node) parts.push(`category: ${labels.node ?? f.node}`);
  if (f.city.length) parts.push(`city: ${f.city.join(", ")}`);
  if (f.country.length) parts.push(`country: ${f.country.join(", ")}`);
  if (f.seller) parts.push(`seller: ${labels.seller ?? f.seller}`);
  if (f.listing) parts.push(`listing: ${labels.listing ?? f.listing}`);
  if (f.status.length) parts.push(`status: ${f.status.join(", ")}`);
  if (f.source.length) parts.push(`source: ${f.source.join(", ")}`);
  if (f.channel.length) parts.push(`channel: ${f.channel.join(", ")}`);
  if (f.provider.length) parts.push(`provider: ${f.provider.join(", ")}`);
  if (f.event.length) parts.push(`event: ${f.event.join(", ")}`);
  if (f.q) parts.push(`search: "${f.q}"`);
  return parts.join(" · ");
};
