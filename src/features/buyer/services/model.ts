/**
 * Services — the pure rules of the buyer screens: which page a `/services/…`
 * segment is, feed queries, the booking form ↔ `POST /api/fixers/bookings`
 * body, and how a booking reads (status, rail, quote, thread, review).
 * Labels, slugs and pipelines come from `@shared/fixers-schema` only.
 * Tested in model.test.ts.
 */
import {
  AVAILABILITY_LABELS,
  BOOKING_RAIL,
  BOOKING_STATUS_LABELS,
  BUYER_CANCELLABLE,
  FIXER_LIMITS,
  SERVICE_TYPES,
  SERVICE_TYPE_LABELS,
  citySlug,
  serviceTypeFromSlug,
  subcategoryFromSlug,
  subcategoryKeys,
  subcategoryLabel,
  type BookingStatus,
  type ServiceType,
  type Subcategory,
} from '@shared/fixers-schema';

import { guestBody, guestProblems, type GuestContact } from '@/features/buyer/kit/guest';
import type { ThreadMessage } from '@/features/buyer/kit/ThreadView';
import { toListingMedia } from '@/features/buyer/machinery/common/media';
import type { ListingMedia } from '@/features/listings/types';

import type { BookingHistoryEntry, BookingMessage, BookingQuote, BuyerBooking, ProviderCard, ProviderDetail, ProviderItem, ServicesFilters, ServicesSitemap, ServicesSort } from './types';

type Param = string | string[] | null | undefined;
const one = (param: Param): string => String((Array.isArray(param) ? param[0] : param) ?? '').trim();
const ID = /^[a-f0-9]{24}$/;

/* ───────────────────────── Paths ───────────────────────── */

export type ServiceSegment = { kind: 'provider'; id: string } | { kind: 'type'; type: ServiceType } | { kind: 'missing' };

/**
 * `/services/[type]` is two pages in one segment, as on the site: a provider
 * slug ends in the 24-hex id ("ali-rawalpindi-<id>", or the bare id); anything
 * else must be a service-type slug ("fixing-installation").
 */
export const resolveServiceSegment = (param: Param): ServiceSegment => {
  const slug = one(param);
  const id = /-([a-f0-9]{24})$/.exec(slug)?.[1] ?? (ID.test(slug) ? slug : null);
  if (id) return { kind: 'provider', id };
  const type = serviceTypeFromSlug(slug);
  return type ? { kind: 'type', type } : { kind: 'missing' };
};

/** `/services/[type]/[sub]` → the type and its sub-category, or null (unknown slug, or a provider slug with a tail). */
export const resolveServiceSub = (typeParam: Param, subParam: Param): { type: ServiceType; sub: Subcategory } | null => {
  const type = serviceTypeFromSlug(one(typeParam));
  const sub = type ? subcategoryFromSlug(type, one(subParam)) : null;
  return type && sub ? { type, sub } : null;
};

/** The cities with ≥ 1 live provider for a type + sub-category (the only city pages that exist). */
export const comboCities = (sitemap: Pick<ServicesSitemap, 'combos'> | null | undefined, type: string, sub: string): string[] =>
  (sitemap?.combos ?? []).filter((c) => c.type === type && c.sub === sub).map((c) => c.city);

/** The city whose slug is `slug`, from the cities that really have providers. */
export const cityFromSlugList = (slug: Param, cities: readonly string[]): string | null => {
  const wanted = one(slug).toLowerCase();
  return wanted ? (cities.find((c) => citySlug(c) === wanted) ?? null) : null;
};

/** The provider's segment under /services — the API's web path is the app's path too. */
export const providerSlug = (provider: { id: string; path?: string | null }): string => {
  const slug = /^\/services\/([^/?#]+)$/.exec(provider.path ?? '')?.[1];
  return slug && resolveServiceSegment(slug).kind === 'provider' ? slug : provider.id;
};

/* ───────────────────────── Feed ───────────────────────── */

export const SORT_OPTIONS: readonly { value: ServicesSort; label: string }[] = [
  { value: 'rating', label: 'Top rated' },
  { value: 'jobs', label: 'Most jobs done' },
  { value: 'newest', label: 'Newest' },
];

export const SERVICES_FILTER_KEYS = ['city', 'sort'] as const;

/** `?city=&sort=` of a list page (the web's filter form). */
export const parseServicesFilters = (params: Record<string, Param>): ServicesFilters => {
  const filters: ServicesFilters = {};
  const city = one(params.city).slice(0, 60);
  if (city) filters.city = city;
  const sort = one(params.sort);
  if (sort === 'rating' || sort === 'jobs' || sort === 'newest') filters.sort = sort;
  return filters;
};

export const hasServicesFilters = (filters: ServicesFilters): boolean => !!(filters.city || (filters.sort && filters.sort !== 'rating'));

/** Query of `GET /api/fixers/feed` (rating is the API's default order — not sent). */
export const feedQuery = (scope: { type?: ServiceType; sub?: string; city?: string }, filters: ServicesFilters = {}): Record<string, string> => {
  const query: Record<string, string> = {};
  if (scope.type) query.type = scope.type;
  if (scope.sub) query.sub = scope.sub;
  const city = scope.city ?? filters.city;
  if (city) query.city = city;
  if (filters.sort && filters.sort !== 'rating') query.sort = filters.sort;
  return query;
};

/** The page heading of the four list pages (the web's). */
export const listHeading = (scope: { type?: ServiceType; sub?: string; cityFixed?: string }): string => {
  const { type, sub, cityFixed } = scope;
  if (cityFixed) return `${sub && type ? subcategoryLabel(type, sub) : type ? SERVICE_TYPE_LABELS[type] : 'Stone services'} in ${cityFixed}`;
  if (sub && type) return `${subcategoryLabel(type, sub)} — ${SERVICE_TYPE_LABELS[type]}`;
  return type ? SERVICE_TYPE_LABELS[type] : 'Stone services';
};

export const typeCount = (sitemap: Pick<ServicesSitemap, 'types'> | null | undefined, type: string): number | undefined => sitemap?.types.find((t) => t.type === type)?.count || undefined;
export const subCount = (sitemap: Pick<ServicesSitemap, 'subcategories'> | null | undefined, type: string, sub: string): number | undefined =>
  sitemap?.subcategories.find((s) => s.type === type && s.sub === sub)?.count || undefined;

export const providerCountLabel = (total: number): string => `${total.toLocaleString('en-US')} provider${total === 1 ? '' : 's'}`;

export const SERVICES_HOW_IT_WORKS: readonly string[] = [
  'Pick a provider, or let StoneMarket choose — tell us the job, the area and your city.',
  'StoneMarket quotes labour, materials, total and the advance. You pay the advance to StoneMarket, never to the provider.',
  'The provider is assigned and does the work; you confirm completion, then the balance is settled.',
];

/* ───────────────────────── Provider ───────────────────────── */

/** "Fixing & installation · Khan Marble Works · 12 yrs · team of 6". */
export const providerSubline = (p: Pick<ProviderCard, 'serviceType' | 'teamName' | 'experienceYears' | 'teamSize'>, full = true): string =>
  [SERVICE_TYPE_LABELS[p.serviceType] ?? 'Services', p.teamName, full && p.experienceYears ? `${p.experienceYears} yrs` : null, full && p.teamSize ? `team of ${p.teamSize}` : null].filter(Boolean).join(' · ');

export const specialityLabels = (p: Pick<ProviderCard, 'serviceType' | 'specialities'>, max?: number): string[] =>
  (max ? p.specialities.slice(0, max) : p.specialities).map((s) => subcategoryLabel(p.serviceType, s)).filter(Boolean);

/** "4.8 (12 reviews)" or "No reviews yet". */
export const ratingText = (p: Pick<ProviderCard, 'ratingAvg' | 'ratingCount'>, short = false): string =>
  p.ratingAvg ? `${p.ratingAvg} (${p.ratingCount}${short ? '' : ` review${p.ratingCount === 1 ? '' : 's'}`})` : 'No reviews yet';

export const availabilityLabel = (availability: string): string => AVAILABILITY_LABELS[availability as keyof typeof AVAILABILITY_LABELS] ?? '';

export const jobsLabel = (jobsDone: number): string | null => (jobsDone > 0 ? `${jobsDone} job${jobsDone === 1 ? '' : 's'} via StoneMarket` : null);

/** "Ali" from "Ali Khan Marble" — the web's "Book Ali". */
export const firstNameOf = (displayName: string): string => displayName.trim().split(/\s+/)[0] ?? '';

/** The media of one portfolio item, as `MediaCarousel` plays it. */
export const itemMedia = (item: ProviderItem): ListingMedia[] => toListingMedia(item.media);

/** Top of the provider page: the intro video first, then every portfolio item's media (ids made unique per item). */
export const providerMedia = (p: Pick<ProviderDetail, 'introVideo' | 'items'>): ListingMedia[] => [
  ...(p.introVideo?.url ? toListingMedia([{ id: 'intro', type: 'video', url: p.introVideo.url, fallbackUrl: p.introVideo.fallbackUrl, thumbnailUrl: p.introVideo.thumbnailUrl }]) : []),
  ...p.items.flatMap((item) => toListingMedia(item.media.map((m) => ({ ...m, id: `${item.id}:${m.id}`, isCover: false })))),
];

/** Sub-category tabs of the portfolio (only when the work spans more than one). */
export const portfolioTabs = (serviceType: string, items: readonly ProviderItem[]): { key: string; label: string }[] => {
  const keys = [...new Set(items.map((i) => i.speciality))];
  return keys.length > 1 ? keys.map((key) => ({ key, label: subcategoryLabel(serviceType, key) || 'Other' })) : [];
};

/** "Flooring · Ziarat White · Lahore". */
export const itemSubline = (serviceType: string, item: Pick<ProviderItem, 'speciality' | 'stoneUsed' | 'city'>): string =>
  [subcategoryLabel(serviceType, item.speciality), item.stoneUsed, item.city].filter(Boolean).join(' · ');

export const advanceNote = (advancePercent: number): string =>
  `StoneMarket quotes the job, holds your advance (${advancePercent}% of the quote), introduces the provider once the booking is confirmed, and settles the balance after you confirm the work. You never pay the provider directly.`;

/* ───────────────────────── Booking form ───────────────────────── */

export interface BookingForm {
  /** true = "let StoneMarket choose" (always true without a provider). */
  choose: boolean;
  type: ServiceType;
  /** Sub-category key of `type`, or ''. */
  sub: string;
  areaSqft: string;
  city: string;
  area: string;
  stone: string;
  /** 'YYYY-MM-DD' or ''. */
  date: string;
  notes: string;
}

/** What the form starts from: the link's params, the chosen provider, the linked order, the account. */
export interface BookingSeed {
  /** `?type=` — a service-type key or slug. */
  typeParam?: string | null;
  provider?: { serviceType: ServiceType; cities: readonly string[] } | null;
  order?: { listing?: { stoneName?: string | null; city?: string | null } | null; deliveryAddress?: string | null } | null;
  accountCity?: string | null;
}

export const serviceTypeFromParam = (param: Param): ServiceType | null => {
  const raw = one(param);
  return (SERVICE_TYPES as readonly string[]).includes(raw) ? (raw as ServiceType) : serviceTypeFromSlug(raw);
};

/**
 * The form the buyer sees = the seed's defaults with their own edits on top.
 * A chosen provider fixes the type; a sub-category that does not belong to
 * the type is dropped. (Derived on every render — no effect copies a prefill.)
 */
export const bookingFormOf = (seed: BookingSeed, edits: Partial<BookingForm> = {}): BookingForm => {
  const choose = seed.provider ? (edits.choose ?? false) : true;
  const type = !choose && seed.provider ? seed.provider.serviceType : (edits.type ?? seed.provider?.serviceType ?? serviceTypeFromParam(seed.typeParam) ?? 'fixing_installation');
  const sub = edits.sub ?? '';
  return {
    choose,
    type,
    sub: subcategoryKeys(type).includes(sub) ? sub : '',
    areaSqft: edits.areaSqft ?? '',
    city: edits.city ?? (seed.order?.listing?.city?.trim() || seed.accountCity?.trim() || seed.provider?.cities[0] || ''),
    area: edits.area ?? seed.order?.deliveryAddress?.trim().slice(0, 120) ?? '',
    stone: edits.stone ?? seed.order?.listing?.stoneName?.trim().slice(0, 120) ?? '',
    date: edits.date ?? '',
    notes: edits.notes ?? '',
  };
};

export interface BookingProblems {
  city?: string;
  areaSqft?: string;
  name?: string;
  phone?: string;
}

const AREA_MAX = 1_000_000;
const sqftOf = (text: string): number | null => {
  const cleaned = text.replace(/[,\s]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return n >= 1 && n <= AREA_MAX ? n : null;
};

export const bookingProblems = (form: BookingForm, signedIn: boolean, guest: GuestContact): BookingProblems => {
  const problems: BookingProblems = signedIn ? {} : { ...guestProblems(guest) };
  if (!form.city.trim()) problems.city = 'Enter your city';
  if (form.areaSqft.trim() && sqftOf(form.areaSqft) === null) problems.areaSqft = 'Enter the area in sq ft as a whole number';
  return problems;
};

/** The linked stone / furniture order of `?order=&vertical=` (both needed for the prefill; a bad id is dropped). */
export const linkedOrderOf = (orderParam: Param, verticalParam: Param): { id: string | null; vertical: 'stone' | 'furniture' | null } => {
  const id = one(orderParam);
  const vertical = one(verticalParam);
  return { id: ID.test(id) ? id : null, vertical: vertical === 'furniture' ? 'furniture' : vertical === 'stone' ? 'stone' : null };
};

export interface BookingBody {
  name?: string;
  phone?: string;
  fixerId?: string;
  letStoneMarketChoose: boolean;
  serviceType: ServiceType;
  speciality?: string;
  areaSqft?: number;
  city: string;
  area?: string;
  stoneText?: string;
  linkedOrderId?: string;
  linkedOrderVertical?: 'stone' | 'furniture';
  preferredDate?: string;
  notes?: string;
  sitePhotoUrls: string[];
}

/**
 * Body of `POST /api/fixers/bookings`. Signed in → no name / phone; a guest
 * sends both. The honeypot `website` is never sent. Guests cannot attach site
 * photos (the upload route needs an account).
 */
export const bookingBody = (
  form: BookingForm,
  context: { signedIn: boolean; guest: GuestContact; fixerId?: string | null; orderId?: string | null; orderVertical?: 'stone' | 'furniture' | null; photos?: readonly string[] },
): BookingBody => {
  const { name, phone } = guestBody(context.signedIn, context.guest);
  const sqft = sqftOf(form.areaSqft);
  const fixerId = !form.choose && context.fixerId ? context.fixerId : null;
  return {
    ...(name ? { name } : {}),
    ...(phone ? { phone } : {}),
    ...(fixerId ? { fixerId } : {}),
    letStoneMarketChoose: !fixerId,
    serviceType: form.type,
    ...(form.sub ? { speciality: form.sub } : {}),
    ...(sqft !== null ? { areaSqft: sqft } : {}),
    city: form.city.trim().slice(0, 60),
    ...(form.area.trim() ? { area: form.area.trim().slice(0, 120) } : {}),
    ...(form.stone.trim() ? { stoneText: form.stone.trim().slice(0, 120) } : {}),
    ...(context.orderId ? { linkedOrderId: context.orderId } : {}),
    ...(context.orderId && context.orderVertical ? { linkedOrderVertical: context.orderVertical } : {}),
    ...(form.date ? { preferredDate: form.date } : {}),
    ...(form.notes.trim() ? { notes: form.notes.trim().slice(0, FIXER_LIMITS.notesMax) } : {}),
    sitePhotoUrls: context.signedIn ? [...(context.photos ?? [])].slice(0, FIXER_LIMITS.maxSitePhotos) : [],
  };
};

const PK_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Choices of "Preferred start date": no preference, then the next `days` Pakistan days from today. */
export const preferredDateOptions = (now: number, days = 60): { value: string; label: string }[] => [
  { value: '', label: 'No preference' },
  ...Array.from({ length: days }, (_, i) => {
    const d = new Date(now + PK_OFFSET_MS + i * DAY_MS);
    const value = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    const date = `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    return { value, label: i === 0 ? `Today — ${date}` : i === 1 ? `Tomorrow — ${date}` : date };
  }),
];

/* ───────────────────────── Bookings ───────────────────────── */

export type StatusTone = 'brand' | 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const TONES: Record<BookingStatus, StatusTone> = {
  new: 'info',
  quoted: 'warning',
  confirmed: 'info',
  advance_received: 'info',
  assigned: 'brand',
  in_progress: 'brand',
  completed: 'success',
  settled: 'success',
  cancelled: 'neutral',
  disputed: 'danger',
};

export const bookingStatusLabel = (status: string | null | undefined): string => {
  const known = BOOKING_STATUS_LABELS[status as BookingStatus];
  if (known) return known;
  const text = String(status ?? '').replace(/_/g, ' ').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Booking';
};

export const bookingStatusMeta = (status: string | null | undefined): { label: string; tone: StatusTone } => ({
  label: bookingStatusLabel(status),
  tone: TONES[status as BookingStatus] ?? 'neutral',
});

export interface RailStep {
  status: BookingStatus;
  label: string;
  state: 'done' | 'current' | 'todo';
}

/** The pipeline as steps; null for an exit (cancelled / disputed) or an unknown status. The final step counts as done. */
export const bookingRail = (status: string | null | undefined): RailStep[] | null => {
  const at = BOOKING_RAIL.indexOf(status as BookingStatus);
  if (at < 0) return null;
  const last = BOOKING_RAIL.length - 1;
  return BOOKING_RAIL.map((s, i) => ({ status: s, label: BOOKING_STATUS_LABELS[s], state: i < at || (i === at && at === last) ? 'done' : i === at ? 'current' : 'todo' }));
};

export const bookingExitNote = (b: Pick<BuyerBooking, 'status' | 'cancelReason'>): string | null =>
  b.status === 'cancelled' ? `Cancelled${b.cancelReason ? ` — ${b.cancelReason}` : ''}` : b.status === 'disputed' ? 'Disputed — the StoneMarket team will contact you' : null;

/** "Fixing & installation · Flooring". */
export const bookingTitle = (b: Pick<BuyerBooking, 'serviceType' | 'speciality'>): string =>
  [SERVICE_TYPE_LABELS[b.serviceType] ?? 'Service booking', b.speciality ? subcategoryLabel(b.serviceType, b.speciality) : null].filter(Boolean).join(' · ');

/** "Lahore · 450 sq ft · Ziarat White · Ali" (the provider's first name only once the API sends it). */
export const bookingSubtitle = (b: Pick<BuyerBooking, 'city' | 'areaSqft' | 'stoneText' | 'provider'>): string =>
  [b.city, b.areaSqft ? `${b.areaSqft.toLocaleString('en-US')} sq ft` : null, b.stoneText, b.provider?.firstName].filter(Boolean).join(' · ');

export const pkr = (n: number | null | undefined): string => (n == null ? '—' : `PKR ${n.toLocaleString('en-US')}`);

/** One line of a list card: "Total PKR 120,000 · advance PKR 36,000 (pending)"; null before the quote. */
export const quoteSummary = (quote: BookingQuote | null | undefined): string | null =>
  quote?.totalAmount != null ? `Total ${pkr(quote.totalAmount)} · advance ${pkr(quote.advanceAmount)} (${quote.advanceStatus})` : null;

export interface QuoteLine {
  key: 'labour' | 'materials' | 'total' | 'advance' | 'balance';
  label: string;
  amount: string;
  /** Payment lines only. */
  received?: boolean;
  strong?: boolean;
}

/** The quote as the buyer reads it (labour, materials, total, advance, balance — never the fee); null until quoted. */
export const quoteLines = (quote: BookingQuote | null | undefined): QuoteLine[] | null => {
  if (!quote || quote.labourAmount == null) return null;
  const lines: QuoteLine[] = [{ key: 'labour', label: `Labour${quote.labourRate ? ` (${pkr(quote.labourRate)} rate)` : ''}`, amount: pkr(quote.labourAmount) }];
  if (quote.materialsAmount != null) lines.push({ key: 'materials', label: 'Materials', amount: pkr(quote.materialsAmount) });
  lines.push({ key: 'total', label: 'Total', amount: pkr(quote.totalAmount), strong: true });
  lines.push({ key: 'advance', label: 'Advance to StoneMarket', amount: pkr(quote.advanceAmount), received: quote.advanceStatus === 'received' });
  if (quote.balanceAmount != null) lines.push({ key: 'balance', label: 'Balance after completion', amount: pkr(quote.balanceAmount), received: quote.balanceStatus === 'received' });
  return lines;
};

/** What "Your provider" says while the API has not revealed anyone yet. */
export const providerPendingNote = (b: Pick<BuyerBooking, 'providerChosen'>): string =>
  `${b.providerChosen ? 'Your chosen provider is confirmed once the advance is received.' : 'StoneMarket is choosing the right provider for this job.'} You will see their name, photo and start date here once assigned.`;

/** Self-serve cancel only before a provider is assigned (`BUYER_CANCELLABLE`). */
export const canCancelBooking = (status: string | null | undefined): boolean => (BUYER_CANCELLABLE as readonly string[]).includes(String(status ?? ''));

/** "Confirm the work is done" — once the provider marked it completed and the buyer has not confirmed yet. */
export const canConfirmCompletion = (b: Pick<BuyerBooking, 'status' | 'buyerConfirmedAt'>): boolean => b.status === 'completed' && !b.buyerConfirmedAt;

/** The API refuses new messages on a cancelled / settled booking. */
export const bookingClosed = (status: string | null | undefined): boolean => status === 'cancelled' || status === 'settled';

export const BOOKING_CLOSED_NOTE = 'This booking is closed. For anything else, message the StoneMarket team.';
export const CANCEL_NOTE = 'Cancelling before a provider is assigned refunds the advance minus transaction charges. After that, StoneMarket decides case by case.';

/** API messages → bubbles. The other side is "StoneMarket" or "Provider" — never a name or number. */
export const toBookingThread = (messages: readonly BookingMessage[] | null | undefined): ThreadMessage[] =>
  (messages ?? []).map((m) => ({
    id: m.id,
    body: m.body?.trim() || m.preview?.trim() || (m.attachments?.length ? 'Attachment' : ''),
    mine: m.sender === 'buyer',
    author: m.sender === 'buyer' ? undefined : m.sender === 'admin' ? 'StoneMarket' : 'Provider',
    createdAt: m.createdAt,
  }));

export interface TimelineEntry {
  key: string;
  label: string;
  note: string | null;
  at: string;
  latest: boolean;
}

const time = (iso: string): number => {
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
};

/** Status history, newest first. */
export const bookingTimeline = (history: readonly BookingHistoryEntry[] | null | undefined): TimelineEntry[] =>
  (history ?? [])
    .map((entry, i) => ({ entry, i }))
    .sort((a, b) => time(b.entry.at) - time(a.entry.at) || b.i - a.i)
    .map(({ entry, i }, position) => ({ key: `${entry.status}:${entry.at}:${i}`, label: bookingStatusLabel(entry.status), note: entry.note?.trim() || null, at: entry.at, latest: position === 0 }));

/** Newest activity first (the API's order, kept stable). */
export const sortBookings = (rows: readonly BuyerBooking[] | null | undefined): BuyerBooking[] => [...(rows ?? [])].sort((a, b) => time(b.updatedAt) - time(a.updatedAt) || a.id.localeCompare(b.id));

/* ───────────────────────── Rating a completed booking ───────────────────────── */

export interface ReviewForm {
  rating: number;
  title: string;
  body: string;
  name: string;
  city: string;
  consent: boolean;
}

export const emptyReviewForm = (account: { name?: string | null; city?: string | null } | null): ReviewForm => ({
  rating: 0,
  title: '',
  body: '',
  name: account?.name?.trim() ?? '',
  city: account?.city?.trim() ?? '',
  consent: true,
});

export interface ReviewProblems {
  rating?: string;
  body?: string;
  name?: string;
  consent?: string;
}

export const reviewProblems = (form: ReviewForm): ReviewProblems => {
  const problems: ReviewProblems = {};
  if (!(form.rating >= 1 && form.rating <= 5)) problems.rating = 'Pick a star rating.';
  if (form.body.trim().length < 10) problems.body = 'Write at least a sentence about the work.';
  if (!form.name.trim()) problems.name = 'Add your name.';
  if (!form.consent) problems.consent = 'Tick the box so we may publish your review.';
  return problems;
};

/** Body of `POST /api/reviews` for a booking (the honeypot `website` is never sent). */
export const reviewBody = (bookingId: string, form: ReviewForm) => ({
  bookingId,
  rating: Math.round(form.rating),
  ...(form.title.trim() ? { title: form.title.trim().slice(0, 80) } : {}),
  body: form.body.trim().slice(0, 1200),
  reviewerName: form.name.trim().slice(0, 80),
  ...(form.city.trim() ? { reviewerCity: form.city.trim().slice(0, 60) } : {}),
  consentPublic: true as const,
});

export const stars = (rating: number): string => {
  const n = Math.max(0, Math.min(5, Math.round(rating)));
  return `${'★'.repeat(n)}${'☆'.repeat(5 - n)}`;
};

/** "★★★★☆ · with StoneMarket for approval". */
export const reviewStatusLine = (review: { status: string; rating: number }): string =>
  `${stars(review.rating)} · ${review.status === 'approved' ? "published on the provider's page" : review.status === 'rejected' ? 'not published' : 'with StoneMarket for approval'}`;

/** Under the provider page's CTA: who may rate, and what happened to a review already sent. */
export const reviewableNote = (reviewed: { status: string } | null | undefined): string =>
  reviewed ? (reviewed.status === 'approved' ? 'Thanks — your review is live on this page.' : 'Your review is with StoneMarket for approval.') : 'Reviews come from completed bookings — book, confirm the work, then rate.';

/* ───────────────────────── Order → service ───────────────────────── */

/** The buyer site shows "Book fixing or polishing for this order" on every order that is not cancelled / disputed. */
export const orderCanBookService = (orderStatus: string | null | undefined): boolean => !!orderStatus && orderStatus !== 'cancelled' && orderStatus !== 'disputed';
