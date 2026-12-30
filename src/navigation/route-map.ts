/**
 * The route map — the ONE place that knows the app's paths and how web URLs
 * map onto them. Pure (tested in route-map.test.ts); M2–M4 extend the two
 * rule tables as screens are added.
 *
 * App paths mirror the web where a screen exists:
 *   buyer site   /listing/<slug>-<id>, /search, /saved, /inquiries
 *   seller app   /dashboard, /dashboard/listings, /dashboard/inquiries, /dashboard/orders, /onboarding
 */
import { CATALOG } from '@shared/catalog-schema';
import { STONE_CATEGORIES, publicListingPath } from '@shared/listing-schema';

import { sellerPathFor } from '@/features/seller/routes';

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
  // buyer — M2 (paths equal the buyer site's wherever the site has the page)
  notifications: '/notifications',
  reels: (listingId?: string) => withQuery('/reels', { start: listingId }),
  reviews: '/reviews',
  /** Leave a review: by invite token, or for an order / a completed booking. */
  reviewInvite: (token: string) => `/review/${token}`,
  reviewWrite: (params: { orderId?: string; bookingId?: string; vertical?: string } = {}) => withQuery('/review', params),
  orders: (vertical?: 'stone' | 'furniture') => withQuery('/orders', { vertical: vertical === 'furniture' ? 'furniture' : undefined }),
  order: (id: string, vertical: 'stone' | 'furniture' = 'stone') => withQuery(`/orders/${id}`, { vertical: vertical === 'furniture' ? 'furniture' : undefined }),
  /** A buyer's inquiry: stone / furniture / supplies have a message thread; machinery / blocks are status-only leads. */
  inquiryThread: (vertical: 'stone' | 'furniture' | 'supplies' | 'machinery' | 'blocks', id: string) =>
    vertical === 'stone' ? `/inquiries/${id}` : `/inquiries/${vertical}/${id}`,
  /** Confirmation after any inquiry / RFQ / booking was sent (`ref` = the Q- number). */
  inquirySent: (params: { ref?: string | null; vertical?: string; id?: string | null; guest?: '1'; account?: 'new' | 'existing'; phone?: string; title?: string }) =>
    withQuery('/inquiry-sent', params as Record<string, string | null | undefined>),
  categories: '/categories',
  category: (slug: string) => `/categories/${slug}`,
  stoneHub: (slug: string) => `/stone/${slug}`,
  stoneCity: (slug: string, citySlug: string) => `/stone/${slug}/${citySlug}`,
  /** Colour hub — the site's /marble/white. */
  colourHub: (category: string, colour: string) => `/colour/${category}/${colour}`,
  /** Category-in-city landing — the site's /marble-in-lahore (slug kept whole). */
  cityLanding: (slug: string) => `/landing/${slug}`,
  rateList: '/rate-list',
  calculator: '/calculator',
  faq: '/faq',
  help: '/help',
  machinery: (slug?: string, citySlug?: string) => ['/machinery', slug, slug ? citySlug : undefined].filter(Boolean).join('/'),
  machineryWanted: '/machinery/wanted',
  blocks: (slug?: string) => ['/blocks', slug].filter(Boolean).join('/'),
  furniture: (slug?: string, citySlug?: string) => ['/furniture', slug, slug ? citySlug : undefined].filter(Boolean).join('/'),
  supplies: (slug?: string) => ['/supplies', slug].filter(Boolean).join('/'),
  /** /services → /<type or provider slug> → /<sub> → /<city>. */
  services: (type?: string, sub?: string, citySlug?: string) => ['/services', type, type ? sub : undefined, type && sub ? citySlug : undefined].filter(Boolean).join('/'),
  serviceBook: (params: { fixer?: string; order?: string; vertical?: string; type?: string } = {}) => withQuery('/services/book', params),
  bookings: '/bookings',
  booking: (id: string) => `/bookings/${id}`,
  // account editing — role-agnostic screens (they act on the active mode's session)
  accountProfile: '/account/profile',
  accountPassword: '/account/password',
  accountPhone: '/account/phone',
  accountEmail: '/account/email',
  accountNotifications: '/account/notifications',
  accountDelete: '/account/delete',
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

/** Stone MATERIAL slugs — the site serves them at the root (/marble, /quartz, /sintered-stone …). */
export const MATERIAL_SLUGS: readonly string[] = CATALOG.filter((n) => n.vertical === 'stone' && (n.parent === 'natural_stone' || n.parent === 'engineered_stone')).map((n) => n.slug);

const ID = '[a-f0-9]{24}';
const SEG = '[A-Za-z0-9_-]+';
const same = (m: RegExpExecArray, q: string) => `${m[0]}${q}`;
const samePath = (m: RegExpExecArray) => m[0];

/** Buyer site paths the app has a screen for (first match wins). A new screen with a web URL = a line here + a test line. */
const BUYER_RULES: readonly LinkRule[] = [
  { pattern: /^\/$/, to: () => appRoutes.buyerHome },
  { pattern: /^\/listing\/([^/]+)$/, to: (m) => `/listing/${m[1]}` },
  { pattern: /^\/search$/, to: (_m, q) => `/search${q}` },
  { pattern: /^\/stone\/([a-z0-9-]+)$/, to: (m) => appRoutes.stoneHub(m[1]!) },
  { pattern: /^\/stone\/([a-z0-9-]+)\/([a-z0-9-]+)$/, to: (m) => appRoutes.stoneCity(m[1]!, m[2]!) },
  { pattern: /^\/saved$/, to: () => appRoutes.saved },
  { pattern: /^\/inquiries$/, to: () => appRoutes.inquiries },
  { pattern: new RegExp(`^/inquiries/(${ID})$`), to: (m) => appRoutes.inquiryThread('stone', m[1]!) },
  { pattern: new RegExp(`^/inquiries/(furniture|supplies|machinery|blocks)/(${ID})$`), to: (m) => appRoutes.inquiryThread(m[1] as 'furniture', m[2]!) },
  { pattern: /^\/inquiries\/.*$/, to: () => appRoutes.inquiries },
  { pattern: /^\/orders$/, to: same },
  { pattern: new RegExp(`^/orders/(${ID})$`), to: same },
  { pattern: /^\/bookings$/, to: () => appRoutes.bookings },
  { pattern: new RegExp(`^/bookings/(${ID})$`), to: (m) => appRoutes.booking(m[1]!) },
  { pattern: /^\/reels$/, to: same },
  { pattern: /^\/notifications$/, to: () => appRoutes.notifications },
  { pattern: /^\/reviews$/, to: () => appRoutes.reviews },
  { pattern: /^\/review$/, to: same },
  { pattern: new RegExp(`^/review/(${SEG})$`), to: (m) => appRoutes.reviewInvite(m[1]!) },
  { pattern: /^\/categories$/, to: () => appRoutes.categories },
  { pattern: new RegExp(`^/categories/(${SEG})$`), to: (m) => appRoutes.category(m[1]!) },
  { pattern: /^\/natural-stone$/, to: () => appRoutes.category('natural-stone') },
  { pattern: /^\/rate-list$/, to: () => appRoutes.rateList },
  { pattern: /^\/calculator$/, to: same },
  { pattern: /^\/faq$/, to: () => appRoutes.faq },
  { pattern: /^\/contact$/, to: () => appRoutes.help },
  // sections (each screen shows "not available" while its flag is off)
  { pattern: new RegExp(`^/machinery(?:/${SEG}){0,2}$`), to: same },
  { pattern: new RegExp(`^/blocks(?:/${SEG})?$`), to: same },
  { pattern: new RegExp(`^/import(/${SEG})?$`), to: (m, q) => `/blocks${m[1] ?? ''}${q}` },
  { pattern: new RegExp(`^/furniture(?:/${SEG}){0,2}$`), to: same },
  { pattern: new RegExp(`^/supplies(?:/${SEG})?$`), to: same },
  { pattern: /^\/services\/book$/, to: same },
  { pattern: new RegExp(`^/services(?:/${SEG}){0,3}$`), to: samePath },
  { pattern: /^\/profile$/, to: () => appRoutes.buyerAccount },
  { pattern: /^\/login$/, to: () => appRoutes.signIn('buyer') },
  { pattern: /^\/signup$/, to: (_m, q) => appRoutes.signUp('buyer', /[?&]phone=([^&]+)/.exec(q)?.[1] ? decodeURIComponent(/[?&]phone=([^&]+)/.exec(q)![1]!) : undefined) },
  // root slugs: /marble (material page), /marble/white (colour hub), /marble-in-lahore (city landing)
  { pattern: /^\/([a-z_]+)-in-([a-z0-9-]+)$/, to: (m) => ((STONE_CATEGORIES as readonly string[]).includes(m[1]!) ? appRoutes.cityLanding(m[0].slice(1)) : (null as unknown as string)) },
  { pattern: /^\/([a-z0-9-]+)$/, to: (m) => (MATERIAL_SLUGS.includes(m[1]!) ? appRoutes.category(m[1]!) : (null as unknown as string)) },
  { pattern: /^\/([a-z0-9_-]+)\/([a-z0-9-]+)$/, to: (m) => (MATERIAL_SLUGS.includes(m[1]!) ? appRoutes.colourHub(m[1]!, m[2]!) : (null as unknown as string)) },
];

/**
 * Seller web-app paths. Every `/dashboard/…` and `/onboarding` path the app has a screen for is listed in
 * `sellerPathFor` (`features/seller/routes.ts`, tested there) — the app mirrors the web paths one to one.
 */
const SELLER_RULES: readonly LinkRule[] = [
  { pattern: /^\/(?:dashboard(?:\/.*)?|onboarding)?$/, to: (m, q) => sellerPathFor(m[0], q) ?? appRoutes.sellerHome },
  { pattern: /^\/login$/, to: () => appRoutes.signIn('seller') },
  { pattern: /^\/signup$/, to: () => appRoutes.signUp('seller') },
  { pattern: /^\/forgot-password$/, to: () => appRoutes.forgotPassword('seller') },
];

/** Paths that exist only in the app (custom-scheme links, in-app navigation). */
const APP_ONLY = /^\/(welcome|sign-in|sign-up|forgot-password|account|dev\/gallery)$/;
/** App-only buyer-side paths added in M2 (no page on the site, or a different URL there). */
const APP_ONLY_M2 = /^\/(account\/(profile|password|phone|email|notifications|delete)|inquiry-sent|help|colour\/[a-z0-9_-]+\/[a-z0-9-]+|landing\/[a-z0-9_-]+|machinery\/wanted)$/;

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
    target = sellerOnly ? applyRules(SELLER_RULES, path, query) : APP_ONLY.test(path) || APP_ONLY_M2.test(path) ? `${path}${query}` : applyRules(BUYER_RULES, path, query);
  }
  return target ? { path: target, mode: modeOfAppPath(target) } : null;
};
