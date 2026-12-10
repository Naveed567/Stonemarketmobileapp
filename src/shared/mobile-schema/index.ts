/* eslint-disable */
// @generated — synced from the web repo (pakages/mobile-schema/index.ts) — do not edit.
// Change the file in the web repo, then run `npm run shared:sync`. Drift check: `npm run shared:check`.

/**
 * Mobile app support — PURE (tested in mobile-schema.test.ts). Shared by the
 * API (`middleware/auth.ts`, `utils/helpers.ts`, `modules/mobile`,
 * notifications push) and, by copy or import, the Expo app (buyer + seller;
 * there is no admin app). Contract: docs/mobile/API.md.
 */

/* ---------------- client header + session ---------------- */

/** The app marks every request with `x-client: mobile`. Browsers never send it. */
export const MOBILE_CLIENT_HEADER = "x-client";
export const MOBILE_CLIENT_VALUE = "mobile";
/** Optional: `x-app-version: 1.4.0`, `x-app-platform: android|ios` (diagnostics only). */
export const MOBILE_VERSION_HEADER = "x-app-version";
export const MOBILE_PLATFORM_HEADER = "x-app-platform";

type HeaderBag = Record<string, unknown> | null | undefined;
const header = (headers: HeaderBag, name: string): string => {
  const v = headers?.[name];
  return (Array.isArray(v) ? String(v[0] ?? "") : typeof v === "string" ? v : "").trim();
};

export const isMobileClient = (headers: HeaderBag): boolean => header(headers, MOBILE_CLIENT_HEADER).toLowerCase() === MOBILE_CLIENT_VALUE;

/** Web sessions (httpOnly cookie) last 7 days; mobile bearer tokens 30 days, renewed by POST /api/auth/refresh. */
export const WEB_SESSION_DAYS = 7;
export const MOBILE_SESSION_DAYS = 30;
export const sessionSeconds = (mobile: boolean) => (mobile ? MOBILE_SESSION_DAYS : WEB_SESSION_DAYS) * 86_400;

/** JWT claim `cl` of a token issued to the app. */
export const MOBILE_TOKEN_CLAIM = "m";

/** Only buyers and sellers may hold a mobile session — admins use the web console. */
export const MOBILE_ROLES = ["buyer", "seller"] as const;
export type MobileRole = (typeof MOBILE_ROLES)[number];
export const mobileRoleAllowed = (role: unknown): role is MobileRole => role === "buyer" || role === "seller";
export const MOBILE_ADMIN_REFUSAL = "Use the web console";

/* ---------------- versions (force-update screen) ---------------- */

/** "1.4.0" → [1,4,0]; junk → null. Up to four numeric parts; a suffix ("-beta", "+12") is ignored. */
export const parseVersion = (v: unknown): number[] | null => {
  const m = /^\s*v?(\d{1,6}(?:\.\d{1,6}){0,3})(?:[-+].*)?\s*$/.exec(typeof v === "string" ? v : "");
  return m ? m[1].split(".").map(Number) : null;
};

/** -1 | 0 | 1; an unparsable version sorts lowest. */
export const compareVersions = (a: unknown, b: unknown): number => {
  const x = parseVersion(a) ?? [];
  const y = parseVersion(b) ?? [];
  if (!x.length || !y.length) return x.length === y.length ? 0 : x.length ? 1 : -1;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
};

/** The installed build is older than the minimum → show the force-update screen. */
export const mustUpdate = (installed: unknown, minVersion: unknown): boolean => !!parseVersion(minVersion) && compareVersions(installed, minVersion) < 0;

/* ---------------- GET /api/mobile/config ---------------- */

export type MobileEnv = Record<string, string | undefined>;

export interface MobileConfig {
  minVersion: { android: string; ios: string };
  latestVersion: { android: string; ios: string };
  storeUrls: { android: string | null; ios: string | null };
  flags: { machinery: boolean; blocks: boolean; furniture: boolean; services: boolean; supplies: boolean; showcase: boolean; push: boolean };
  whatsappNumber: string | null;
  supportPhone: string | null;
  urls: { buyer: string; seller: string; terms: string | null; privacy: string; sellerTerms: string | null; guarantee: string };
  session: { mobileDays: number; refreshAfterDays: number };
  accountDeletionDays: number;
}

const on = (v: string | undefined) => v === "true";
const version = (v: string | undefined, fallback: string) => (parseVersion(v) ? String(v).trim() : fallback);
const base = (v: string | undefined, fallback: string) => {
  const s = (v || "").trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(s) ? s : fallback;
};
const urlOrNull = (v: string | undefined) => {
  const s = (v || "").trim();
  return /^https?:\/\//i.test(s) || /^market:\/\//i.test(s) || /^itms-apps:\/\//i.test(s) ? s : null;
};
const digits = (v: string | undefined) => {
  const s = (v || "").replace(/[^\d]/g, "");
  return s.length >= 10 && s.length <= 15 ? s : null;
};

export const ACCOUNT_DELETION_DAYS_DEFAULT = 30;
export const accountDeletionDays = (env: MobileEnv): number => {
  const n = Number(env.ACCOUNT_DELETION_DAYS);
  return Number.isInteger(n) && n >= 1 && n <= 90 ? n : ACCOUNT_DELETION_DAYS_DEFAULT;
};

/** Everything the app needs before sign-in: feature flags, force-update versions, support contacts, legal links. */
export const mobileConfig = (env: MobileEnv): MobileConfig => {
  const buyer = base(env.BUYER_UI_URL, "https://stonemarket.pk");
  const seller = base(env.SELLER_UI_URL, "https://seller.stonemarket.pk");
  const minAndroid = version(env.MOBILE_MIN_VERSION_ANDROID, "1.0.0");
  const minIos = version(env.MOBILE_MIN_VERSION_IOS, "1.0.0");
  const latest = (v: string | undefined, min: string) => {
    const l = version(v ?? env.MOBILE_LATEST_VERSION, min);
    return compareVersions(l, min) < 0 ? min : l; // latest is never below the minimum
  };
  return {
    minVersion: { android: minAndroid, ios: minIos },
    latestVersion: { android: latest(env.MOBILE_LATEST_VERSION_ANDROID, minAndroid), ios: latest(env.MOBILE_LATEST_VERSION_IOS, minIos) },
    storeUrls: { android: urlOrNull(env.MOBILE_STORE_URL_ANDROID), ios: urlOrNull(env.MOBILE_STORE_URL_IOS) },
    flags: {
      machinery: on(env.FEATURE_MACHINERY),
      blocks: on(env.FEATURE_BLOCKS) || on(env.FEATURE_IMPORT),
      furniture: on(env.FEATURE_FURNITURE),
      services: on(env.FEATURE_FIXERS),
      supplies: on(env.FEATURE_SUPPLIES),
      showcase: on(env.FEATURE_SHOWCASE),
      push: on(env.FEATURE_PUSH),
    },
    whatsappNumber: digits(env.MOBILE_WHATSAPP_NUMBER ?? env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? env.WHATSAPP_NUMBER),
    supportPhone: digits(env.MOBILE_SUPPORT_PHONE),
    urls: {
      buyer,
      seller,
      // the buyer site has /privacy and /guarantee; there is no public terms page yet → null until MOBILE_TERMS_URL is set
      terms: base(env.MOBILE_TERMS_URL, "") || null,
      privacy: base(env.MOBILE_PRIVACY_URL, `${buyer}/privacy`),
      sellerTerms: base(env.MOBILE_SELLER_TERMS_URL, "") || null,
      guarantee: `${buyer}/guarantee`,
    },
    session: { mobileDays: MOBILE_SESSION_DAYS, refreshAfterDays: 1 },
    accountDeletionDays: accountDeletionDays(env),
  };
};

/* ---------------- push tokens ---------------- */

export const DEVICE_PLATFORMS = ["android", "ios"] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

/** `ExponentPushToken[…]` / `ExpoPushToken[…]` (what expo-notifications returns). */
export const EXPO_TOKEN_RE = /^Expo(?:nent)?PushToken\[[A-Za-z0-9_\-:.]{8,200}\]$/;
export const isExpoPushToken = (v: unknown): v is string => typeof v === "string" && EXPO_TOKEN_RE.test(v);

/* ---------------- notification link → app route ---------------- */

export type MobileAudience = "buyer" | "seller";

/**
 * The app mirrors the web paths, so a notification's `link` (a path in the
 * buyer site or the seller portal) IS the app route when the app has that
 * screen. `:id` = one path segment. Anything else opens the notifications
 * screen. Add a pattern when the app gains a screen.
 */
export const MOBILE_ROUTES: Record<MobileAudience, readonly string[]> = {
  seller: [
    "/dashboard",
    "/onboarding",
    "/dashboard/account",
    "/dashboard/notifications",
    "/dashboard/settings/notifications",
    "/dashboard/reports",
    "/dashboard/listings",
    "/dashboard/listings/new",
    "/dashboard/furniture",
    "/dashboard/furniture/new",
    "/dashboard/machinery",
    "/dashboard/machinery/new",
    "/dashboard/blocks",
    "/dashboard/blocks/new",
    "/dashboard/supplies",
    "/dashboard/supplies/new",
    "/dashboard/inquiries",
    "/dashboard/inquiries/:id",
    "/dashboard/inquiries/furniture/:id",
    "/dashboard/inquiries/supplies/:id",
    "/dashboard/orders",
    "/dashboard/orders/:id",
    "/dashboard/orders/furniture/:id",
    "/dashboard/services",
    "/dashboard/services/profile",
    "/dashboard/services/portfolio",
    "/dashboard/services/portfolio/new",
    "/dashboard/services/bookings",
    "/dashboard/services/bookings/:id",
  ],
  buyer: [
    "/",
    "/search",
    "/profile",
    "/notifications",
    "/saved",
    "/inquiries",
    "/inquiries/:id",
    "/inquiries/furniture/:id",
    "/inquiries/supplies/:id",
    "/orders",
    "/bookings",
    "/bookings/:id",
    "/services",
    "/services/book",
    "/machinery",
    "/blocks",
    "/furniture",
    "/supplies",
    "/categories",
    "/rate-list",
  ],
};

export const MOBILE_FALLBACK_ROUTE: Record<MobileAudience, string> = { seller: "/dashboard/notifications", buyer: "/notifications" };

const RESERVED_ID = new Set(["new", "furniture", "supplies"]);
const compileRoute = (pattern: string) =>
  new RegExp(`^${pattern.split("/").map((s) => (s === ":id" ? "([A-Za-z0-9_-]{1,80})" : s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("/")}$`);
const COMPILED: Record<MobileAudience, { pattern: string; re: RegExp }[]> = {
  seller: MOBILE_ROUTES.seller.map((pattern) => ({ pattern, re: compileRoute(pattern) })),
  buyer: MOBILE_ROUTES.buyer.map((pattern) => ({ pattern, re: compileRoute(pattern) })),
};

/** The matched pattern (e.g. "/dashboard/inquiries/:id") or null — for analytics / typed navigation. */
export const mobileRoutePattern = (audience: MobileAudience, link: unknown): string | null => {
  const path = cleanPath(link);
  if (path === null) return null;
  for (const { pattern, re } of COMPILED[audience] ?? []) {
    const m = re.exec(path);
    if (m && !(pattern.endsWith("/:id") && RESERVED_ID.has(m[m.length - 1]))) return pattern;
  }
  return null;
};

/** Path only (query / hash dropped, trailing slash trimmed); absolute URLs, "//host", ".." and junk → null. */
function cleanPath(link: unknown): string | null {
  if (typeof link !== "string") return null;
  const raw = link.trim();
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || /[\s\u0000-\u001f]/.test(raw)) return null;
  const path = raw.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (path.split("/").includes("..")) return null;
  return path;
}

/**
 * Notification link → the route the app opens. Known screen → the same path
 * (with its query string, hash dropped); unknown / empty / unsafe → the
 * notifications screen of that audience.
 */
export const mobileRouteFor = (audience: MobileAudience, link: unknown): string => {
  const fallback = MOBILE_FALLBACK_ROUTE[audience] ?? MOBILE_FALLBACK_ROUTE.buyer;
  if (!mobileRoutePattern(audience, link)) return fallback;
  const raw = String(link).trim().split("#")[0];
  const [p, q] = raw.split("?");
  const path = p.replace(/\/+$/, "") || "/";
  return q ? `${path}?${q}` : path;
};
