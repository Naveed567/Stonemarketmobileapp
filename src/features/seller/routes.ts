/**
 * Every seller path — the same paths as the seller web app
 * (`seller.stonemarket.pk/dashboard/…`), so a notification's `route`
 * (`mobileRouteFor` in `@shared/mobile-schema`) opens the right screen as is.
 * Screens navigate with these, never with string literals.
 */
const q = (path: string, params: Record<string, string | null | undefined>): string => {
  const parts = Object.entries(params)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  return parts.length ? `${path}?${parts.join('&')}` : path;
};

export type InquiryVertical = 'stone' | 'furniture' | 'supplies';
export type OrderVertical = 'stone' | 'furniture';
/** Sections with a list + "new / edit" form of the same shape. */
export type ListingSection = 'furniture' | 'machinery' | 'blocks' | 'supplies';

export const sellerRoutes = {
  home: '/dashboard',
  onboarding: (step?: string) => q('/onboarding', { step }),

  listings: '/dashboard/listings',
  listingNew: '/dashboard/listings/new',
  listingEdit: (id: string) => `/dashboard/listings/${id}/edit`,

  section: (section: ListingSection) => `/dashboard/${section}`,
  /** The section's form: no id = new, an id = edit (the web's `/new?id=`). */
  sectionForm: (section: ListingSection, id?: string) => q(`/dashboard/${section}/new`, { id }),
  machineryInquiries: '/dashboard/machinery/inquiries',
  blockInquiries: '/dashboard/blocks/inquiries',

  inquiries: (vertical?: InquiryVertical) => q('/dashboard/inquiries', { vertical: vertical === 'stone' ? undefined : vertical }),
  inquiry: (id: string, vertical: InquiryVertical = 'stone') => (vertical === 'stone' ? `/dashboard/inquiries/${id}` : `/dashboard/inquiries/${vertical}/${id}`),
  orders: (vertical?: OrderVertical) => q('/dashboard/orders', { vertical: vertical === 'stone' ? undefined : vertical }),
  order: (id: string, vertical: OrderVertical = 'stone') => (vertical === 'stone' ? `/dashboard/orders/${id}` : `/dashboard/orders/furniture/${id}`),

  services: '/dashboard/services',
  servicesProfile: '/dashboard/services/profile',
  servicesPortfolio: '/dashboard/services/portfolio',
  servicesPortfolioForm: (id?: string) => q('/dashboard/services/portfolio/new', { id }),
  servicesBookings: '/dashboard/services/bookings',
  servicesBooking: (id: string) => `/dashboard/services/bookings/${id}`,

  reports: '/dashboard/reports',
  notifications: '/dashboard/notifications',
  notificationSettings: '/dashboard/settings/notifications',

  account: '/dashboard/account',
  accountProfile: '/dashboard/account/profile',
  accountSecurity: '/dashboard/account/security',
  accountLines: '/dashboard/account/lines',
} as const;

const ID = '[A-Za-z0-9_-]{1,80}';

/**
 * Seller web path → app path, for links the app has a screen for. Returns null
 * for anything else (the caller falls back to the dashboard). Pure — used by
 * `resolveLink` in `@/navigation/route-map` and tested in routes.test.ts.
 */
export const sellerPathFor = (path: string, query = ''): string | null => {
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  if (p === '/' || p === '/dashboard') return sellerRoutes.home;
  if (p === '/onboarding') return `/onboarding${query}`;
  const exact = new Set<string>([
    '/dashboard/listings',
    '/dashboard/listings/new',
    '/dashboard/furniture',
    '/dashboard/furniture/new',
    '/dashboard/machinery',
    '/dashboard/machinery/new',
    '/dashboard/machinery/inquiries',
    '/dashboard/blocks',
    '/dashboard/blocks/new',
    '/dashboard/blocks/inquiries',
    '/dashboard/supplies',
    '/dashboard/supplies/new',
    '/dashboard/inquiries',
    '/dashboard/orders',
    '/dashboard/services',
    '/dashboard/services/profile',
    '/dashboard/services/portfolio',
    '/dashboard/services/portfolio/new',
    '/dashboard/services/bookings',
    '/dashboard/reports',
    '/dashboard/notifications',
    '/dashboard/settings/notifications',
    '/dashboard/account',
    '/dashboard/account/profile',
    '/dashboard/account/security',
    '/dashboard/account/lines',
  ]);
  if (exact.has(p)) return `${p}${query}`;
  const patterns: readonly RegExp[] = [
    new RegExp(`^/dashboard/listings/${ID}/edit$`),
    new RegExp(`^/dashboard/inquiries/(?:furniture/|supplies/)?${ID}$`),
    new RegExp(`^/dashboard/orders/(?:furniture/)?${ID}$`),
    new RegExp(`^/dashboard/services/bookings/${ID}$`),
  ];
  if (patterns.some((re) => re.test(p))) return `${p}${query}`;
  // The web's listing preview has no app screen of its own — the editor shows the same listing.
  const preview = new RegExp(`^/dashboard/listings/(${ID})/preview$`).exec(p);
  if (preview) return sellerRoutes.listingEdit(preview[1]!);
  return null;
};
