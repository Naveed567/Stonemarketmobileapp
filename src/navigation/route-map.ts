/**
 * The route map — the ONE place that knows the app's paths and how web URLs
 * map onto them. Pure (tested in route-map.test.ts); M2–M4 extend the two
 * rule tables as screens are added.
 *
 * App paths mirror the web where a screen exists:
 *   buyer site   /listing/<slug>-<id>, /search, /saved, /inquiries
 *   seller app   /dashboard, /dashboard/listings, /dashboard/inquiries, /dashboard/orders, /onboarding
 */
import { publicListingPath } from '@shared/listing-schema';

export type AppMode = 'buyer' | 'seller';

const withQuery = (path: string, params: Record<string, string | null | undefined>): string => {
  const parts = Object.entries(params)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  return parts.length ? `${path}?${parts.join('&')}` : path;
};

/** Every in-app path. Screens navigate with these — never with string literals. */
export const appRoutes = {
  // auth
  welcome: '/welcome',
  signIn: (role: AppMode, phone?: string) => withQuery('/sign-in', { role, phone }),
  signUp: (role: AppMode, phone?: string) => withQuery('/sign-up', { role, phone }),
  forgotPassword: (role: AppMode, phone?: string) => withQuery('/forgot-password', { role, phone }),
  // buyer
  buyerHome: '/',
  search: (params: { q?: string; node?: string; city?: string } = {}) => withQuery('/search', params),
  saved: '/saved',
  inquiries: '/inquiries',
  buyerAccount: '/account',
  listing: (listing: { id: string; stoneName: string; stoneCategory: string; city: string }) => publicListingPath(listing),
  listingById: (id: string) => `/listing/${id}`,
  // seller
  sellerHome: '/dashboard',
  sellerListings: '/dashboard/listings',
  sellerInquiries: '/dashboard/inquiries',
  sellerOrders: '/dashboard/orders',
  sellerAccount: '/dashboard/account',
  sellerOnboarding: '/onboarding',
  // dev
  uiGallery: '/dev/gallery',
} as const;

export const homeFor = (mode: AppMode): string => (mode === 'seller' ? appRoutes.sellerHome : appRoutes.buyerHome);
export const accountFor = (mode: AppMode): string => (mode === 'seller' ? appRoutes.sellerAccount : appRoutes.buyerAccount);

/** "/listing/black-galaxy-granite-lahore-6b07c9a32735c13fd02ccbd3" → the id (the slug words are decoration). */
export const idFromListingParam = (param: string | null | undefined): string | null => /([a-f0-9]{24})$/.exec(String(param ?? ''))?.[1] ?? null;

/* ───────────────────────── Web URL → app path ───────────────────────── */

export interface LinkHosts {
  buyer: readonly string[];
  seller: readonly string[];
}

/** Hosts whose links belong to the app (keep in step with app.config.ts). */
export const DEFAULT_LINK_HOSTS: LinkHosts = {
  buyer: ['stonemarket.pk', 'www.stonemarket.pk'],
  seller: ['seller.stonemarket.pk'],
};

export const APP_SCHEME = 'stonemarket';

interface LinkRule {
  /** Matched against the path (no query string, no trailing slash). */
  pattern: RegExp;
  /** The app path; receives the regex match and the original query string ("" or "?a=b"). */
  to: (match: RegExpExecArray, query: string) => string;
}

/** Buyer site paths the app has a screen for. Add a line when M2 adds a screen (stone hubs, inquiry threads, orders …). */
const BUYER_RULES: readonly LinkRule[] = [
  { pattern: /^\/$/, to: () => appRoutes.buyerHome },
  { pattern: /^\/listing\/([^/]+)$/, to: (m) => `/listing/${m[1]}` },
  { pattern: /^\/search$/, to: (_m, q) => `/search${q}` },
  // Stone hubs get their own screen in M2; until then a hub link searches for the stone.
  { pattern: /^\/stone\/([a-z0-9-]+)(?:\/[^/]+)?$/, to: (m) => appRoutes.search({ q: m[1]!.replace(/-/g, ' ') }) },
  { pattern: /^\/saved$/, to: () => appRoutes.saved },
  // Inquiry threads open the Inquiries tab until M2 adds the thread screen.
  { pattern: /^\/inquiries(?:\/.*)?$/, to: () => appRoutes.inquiries },
  { pattern: /^\/profile$/, to: () => appRoutes.buyerAccount },
  { pattern: /^\/login$/, to: () => appRoutes.signIn('buyer') },
  { pattern: /^\/signup$/, to: () => appRoutes.signUp('buyer') },
];

/** Seller web-app paths the app has a screen for. M3 adds the detail screens. */
const SELLER_RULES: readonly LinkRule[] = [
  { pattern: /^\/$/, to: () => appRoutes.sellerHome },
  { pattern: /^\/dashboard$/, to: () => appRoutes.sellerHome },
  { pattern: /^\/dashboard\/listings(?:\/.*)?$/, to: () => appRoutes.sellerListings },
  { pattern: /^\/dashboard\/inquiries(?:\/.*)?$/, to: () => appRoutes.sellerInquiries },
  { pattern: /^\/dashboard\/orders(?:\/.*)?$/, to: () => appRoutes.sellerOrders },
  { pattern: /^\/dashboard\/account$/, to: () => appRoutes.sellerAccount },
  { pattern: /^\/dashboard\/.+$/, to: () => appRoutes.sellerHome },
  { pattern: /^\/onboarding$/, to: () => appRoutes.sellerOnboarding },
  { pattern: /^\/login$/, to: () => appRoutes.signIn('seller') },
  { pattern: /^\/signup$/, to: () => appRoutes.signUp('seller') },
  { pattern: /^\/forgot-password$/, to: () => appRoutes.forgotPassword('seller') },
];

/** Paths that exist only in the app (custom-scheme links, in-app navigation). */
const APP_ONLY = /^\/(welcome|sign-in|sign-up|forgot-password|account|dev\/gallery)$/;

const applyRules = (rules: readonly LinkRule[], path: string, query: string): string | null => {
  for (const rule of rules) {
    const match = rule.pattern.exec(path);
    if (match) return rule.to(match, query);
  }
  return null;
};

export interface ResolvedLink {
  /** In-app path (with query string). */
  path: string;
  /** Which side of the app the link belongs to; null when it is neutral (auth screens). */
  mode: AppMode | null;
}

const modeOfAppPath = (path: string): AppMode | null => {
  const bare = path.split('?')[0]!;
  if (bare === '/dashboard' || bare.startsWith('/dashboard/') || bare === '/onboarding') return 'seller';
  if (APP_ONLY.test(bare) && bare !== '/account') return null;
  return 'buyer';
};

/**
 * Turns an incoming link into an app path:
 *   https://stonemarket.pk/listing/x-<id>       → /listing/x-<id>          (buyer)
 *   https://seller.stonemarket.pk/dashboard/…   → /dashboard/…             (seller)
 *   stonemarket://listing/<id>, /listing/<id>   → /listing/<id>
 * Returns null for anything the app has no screen for (the caller opens the
 * browser or falls back to home).
 */
export const resolveLink = (input: string | null | undefined, hosts: LinkHosts = DEFAULT_LINK_HOSTS): ResolvedLink | null => {
  const raw = String(input ?? '').trim();
  if (!raw) return null;

  let host: string | null = null;
  let rest = raw;
  const url = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)(.*)$/i.exec(raw);
  if (url) {
    const scheme = url[1]!.toLowerCase();
    if (scheme === 'http' || scheme === 'https') {
      host = url[2]!.toLowerCase().replace(/:\d+$/, '');
      rest = url[3] || '/';
    } else if (scheme === APP_SCHEME) {
      // stonemarket://listing/abc → the "host" is the first path segment
      rest = `/${url[2]}${url[3]}`;
    } else return null;
  }

  const [beforeHash] = rest.split('#');
  const qIndex = beforeHash!.indexOf('?');
  const query = qIndex >= 0 ? beforeHash!.slice(qIndex) : '';
  let path = (qIndex >= 0 ? beforeHash!.slice(0, qIndex) : beforeHash!) || '/';
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');

  let target: string | null;
  if (host) {
    if (hosts.buyer.includes(host)) target = applyRules(BUYER_RULES, path, query);
    else if (hosts.seller.includes(host)) target = applyRules(SELLER_RULES, path, query);
    else return null;
  } else {
    // App scheme / bare path: seller paths are unambiguous (/dashboard, /onboarding); the rest are buyer or app-only.
    const sellerOnly = path === '/dashboard' || path.startsWith('/dashboard/') || path === '/onboarding';
    target = sellerOnly ? applyRules(SELLER_RULES, path, query) : APP_ONLY.test(path) ? `${path}${query}` : applyRules(BUYER_RULES, path, query);
  }
  return target ? { path: target, mode: modeOfAppPath(target) } : null;
};
