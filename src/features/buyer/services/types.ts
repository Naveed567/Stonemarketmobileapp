/**
 * Services (providers — "fixers" in the API) as the API sends them to a BUYER:
 * web repo `apps/api/src/modules/fixers/fixers.public.ts` (`publicFixer`,
 * `shieldBooking`) and `docs/mobile/API.md`, Fragment D. A provider card never
 * carries a phone; a booking names the provider (first name, photo) only from
 * `assigned` on, and never a phone — every message goes through StoneMarket.
 */
import type { Availability, BookingStatus, ServiceType } from '@shared/fixers-schema';

import type { FeedPage } from '@/features/buyer/kit';

/** `ProviderCard` of `GET /api/fixers/feed`. */
export interface ProviderCard {
  id: string;
  displayName: string;
  teamName: string | null;
  serviceType: ServiceType;
  /** Sub-category keys of `serviceType`. */
  specialities: string[];
  cities: string[];
  areas: string[];
  rateMin: number | null;
  rateMax: number | null;
  rateUnit: string;
  /** "PKR 60–90 per sq ft" | "PKR 2,500 per day" | "Rates on request". */
  rateLabel: string;
  availability: Availability;
  availableFrom: string | null;
  experienceYears: number | null;
  teamSize: number | null;
  languages: string[];
  verified: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  jobsDone: number;
  photoUrl: string | null;
  /** ≤ 3 cover URLs of approved portfolio items. */
  thumbnails: string[];
  /** "/services/<name>-<city>-<id>" — the same path in the app. */
  path: string;
  createdAt: string;
}

export interface ProviderItemMedia {
  id: string;
  type: 'image' | 'video';
  url: string;
  fallbackUrl: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  isCover: boolean;
}

/** One approved piece of work in a provider's portfolio. */
export interface ProviderItem {
  id: string;
  speciality: string;
  title: string;
  description: string | null;
  stoneUsed: string | null;
  city: string | null;
  coverUrl: string | null;
  media: ProviderItemMedia[];
}

export interface ProviderReview {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  reviewerName: string;
  reviewerCity: string | null;
  createdAt: string;
}

/** `ProviderDetail` of `GET /api/fixers/item/:param`. */
export interface ProviderDetail extends ProviderCard {
  intro: string | null;
  materialsNote: string | null;
  introVideo: { url: string; fallbackUrl: string | null; thumbnailUrl: string | null } | null;
  items: ProviderItem[];
  reviews: ProviderReview[];
}

export interface ProviderPage {
  provider: ProviderDetail;
  /** Share of the quoted total paid in advance to StoneMarket (0–100). */
  advancePercent: number;
}

/** `GET /api/fixers/feed` → `{ success, page, total, hasMore, providers }`. */
export interface ServicesFeed extends FeedPage {
  total: number;
  providers: ProviderCard[];
}

/** `GET /api/fixers/sitemap` — the facet source (which types / sub-categories / cities have ≥ 1 live provider). */
export interface ServicesSitemap {
  providers: { id: string; path: string; updatedAt: string }[];
  types: { type: string; count: number }[];
  subcategories: { type: string; sub: string; count: number }[];
  cities: { city: string; count: number }[];
  combos: { type: string; sub: string; city: string; count: number }[];
}

export type ServicesSort = 'rating' | 'jobs' | 'newest';

/** What the list pages filter by (type / sub come from the path). */
export interface ServicesFilters {
  city?: string;
  sort?: ServicesSort;
}

export type PaymentStatus = 'pending' | 'received';

export interface BookingMessage {
  id: string;
  sender: 'buyer' | 'seller' | 'admin';
  body: string;
  createdAt: string;
  /** Photos / voice notes sent from the web chat — the app shows `preview` for them. */
  attachments?: unknown[];
  readAt?: string | null;
  /** The text, else "📷 Photo" / "🎤 Voice message (0:07)". */
  preview?: string;
}

export interface BookingHistoryEntry {
  status: string;
  note: string | null;
  at: string;
}

/** The buyer's side of the quote — never the StoneMarket fee or the provider's payout. */
export interface BookingQuote {
  labourRate: number | null;
  labourAmount: number | null;
  materialsAmount: number | null;
  totalAmount: number | null;
  advanceAmount: number | null;
  advanceStatus: PaymentStatus;
  balanceAmount: number | null;
  balanceStatus: PaymentStatus;
}

/** `Booking(buyer)` — `GET /api/fixers/bookings[/:id]`. */
export interface BuyerBooking {
  id: string;
  refNumber: string | null;
  status: BookingStatus;
  serviceType: ServiceType;
  speciality: string | null;
  areaSqft: number | null;
  city: string;
  area: string | null;
  stoneText: string | null;
  linkedOrderId: string | null;
  linkedOrderVertical: string | null;
  preferredDate: string | null;
  notes: string | null;
  sitePhotoUrls: string[];
  letStoneMarketChoose: boolean;
  /** A provider is set on the booking (who it is stays hidden until `assigned`). */
  providerChosen: boolean;
  startDate: string | null;
  startedAt: string | null;
  completedAt: string | null;
  buyerConfirmedAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  /** Oldest first. */
  statusHistory: BookingHistoryEntry[];
  /** Oldest first — ONE thread shared by the buyer, StoneMarket and (once assigned) the provider. */
  messages: BookingMessage[];
  quote: BookingQuote;
  /** null until the API reveals it (from `assigned` on). First name and photo only — never a phone. */
  provider: { firstName: string; photoUrl: string | null; startDate: string | null; path: string } | null;
  /** Only on `GET /bookings/:id`. */
  review?: { id: string; status: 'pending' | 'approved' | 'rejected'; rating: number; createdAt: string } | null;
  canReview?: boolean;
}

/** `POST /api/fixers/bookings` → 201. */
export interface BookingCreated {
  booking: BuyerBooking;
  refNumber: string | null;
  guest?: boolean;
  account?: 'new' | 'existing' | null;
}

/** `GET /api/fixers/reviewable?fixerId=`. */
export interface Reviewable {
  bookingId: string | null;
  reviewed: { status: string } | null;
}
