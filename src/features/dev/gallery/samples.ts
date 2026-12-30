/**
 * Static sample rows for the UI gallery. No photo URLs (the gallery makes no
 * network calls) and — as everywhere in the app — never a seller's name or
 * number: only the label the API sends ("Verified seller — <city>").
 */
import type { InquiryRow } from '@/features/buyer/inquiries/list-model';
import type { PublicFurniture } from '@/features/buyer/furniture/types';
import type { PublicReview } from '@/features/buyer/reviews/types';
import type { ProviderCard, ProviderItem } from '@/features/buyer/services/types';
import type { PublicSupply } from '@/features/buyer/supplies/types';
import type { PublicListing } from '@/features/listings/types';
import type { AppNotification } from '@/features/notifications/types';

export const SAMPLE_LISTING: PublicListing = {
  id: '000000000000000000000000',
  refNumber: 'SM-1000',
  title: 'Sample Ziarat White Marble',
  description: null,
  stoneCategory: 'marble',
  stoneName: 'Ziarat White',
  altNames: [],
  originCity: null,
  form: 'slab',
  finish: 'polished',
  priceAmount: 450,
  priceUnit: 'per_sqft',
  priceType: 'fixed',
  thicknessMm: 18,
  sizeDescription: null,
  availableQuantity: null,
  city: 'Rawalpindi',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  coverUrl: null,
  media: [],
  seller: { label: 'Verified seller — Rawalpindi' },
};

export const SAMPLE_INQUIRIES: InquiryRow[] = [
  {
    key: 'stone:1',
    vertical: 'stone',
    id: '1',
    ref: 'Q-1042',
    title: 'Ziarat White Marble',
    coverUrl: null,
    status: 'forwarded',
    updatedAt: '2026-01-05T09:30:00.000Z',
    preview: 'StoneMarket: The seller has 1,200 sq ft ready in 18 mm.',
    detail: 'Rs 450/sq ft · 800 sq ft',
    thread: true,
  },
  {
    key: 'machinery:2',
    vertical: 'machinery',
    id: '2',
    ref: 'Q-1043',
    title: 'Bridge saw, 2019',
    coverUrl: null,
    status: 'contacted',
    updatedAt: '2026-01-03T14:00:00.000Z',
    preview: 'Is installation in Lahore included?',
    detail: null,
    thread: false,
  },
];

export const SAMPLE_PROVIDER: ProviderCard = {
  id: 'p1',
  displayName: 'Sample Stone Works',
  teamName: null,
  serviceType: 'fixing_installation',
  specialities: ['flooring', 'stairs', 'kitchen_counter'],
  cities: ['Lahore', 'Faisalabad'],
  areas: [],
  rateMin: 60,
  rateMax: 90,
  rateUnit: 'per_sqft',
  rateLabel: 'PKR 60–90 per sq ft',
  availability: 'available',
  availableFrom: null,
  experienceYears: 12,
  teamSize: 6,
  languages: ['Urdu', 'Punjabi'],
  verified: true,
  ratingAvg: 4.6,
  ratingCount: 18,
  jobsDone: 42,
  photoUrl: null,
  thumbnails: [],
  path: '/services/sample-stone-works-lahore-p1',
  createdAt: '2026-01-01T00:00:00.000Z',
};

export const SAMPLE_PORTFOLIO: ProviderItem[] = [
  { id: 'w1', speciality: 'flooring', title: 'Drawing room floor', description: 'Book-matched slabs, mirror polish.', stoneUsed: 'Ziarat White', city: 'Lahore', coverUrl: null, media: [] },
  { id: 'w2', speciality: 'stairs', title: 'Floating stairs', description: null, stoneUsed: 'Black Granite', city: 'Lahore', coverUrl: null, media: [] },
  { id: 'w3', speciality: 'kitchen_counter', title: 'Kitchen counter', description: null, stoneUsed: 'Sunny Grey', city: 'Faisalabad', coverUrl: null, media: [] },
];

export const SAMPLE_REVIEW: PublicReview = {
  id: 'r1',
  rating: 5,
  title: 'Exactly the slab we saw on video',
  body:
    'We ordered 900 sq ft of Ziarat White for our new house. The StoneMarket advisor confirmed the lot on a video call, the rate did not change, and the delivery reached Islamabad on the promised day. ' +
    'Two slabs had a chipped corner and they were replaced without an argument.',
  reviewerName: 'Ayesha',
  reviewerCity: 'Islamabad',
  channel: 'platform',
  source: 'account',
  createdAt: '2026-01-02T00:00:00.000Z',
  media: [],
};

export const SAMPLE_FURNITURE: PublicFurniture = {
  id: 'f1',
  refNumber: 'SF-1001',
  title: 'Onyx centre table',
  category: 'centre_table',
  stoneUsed: 'Green Onyx',
  description: null,
  lengthCm: 120,
  widthCm: 60,
  heightCm: 45,
  weightKg: 80,
  finish: 'polished',
  colour: 'Green',
  priceType: 'fixed',
  priceAmount: 85000,
  quantity: 3,
  madeToOrder: false,
  leadTimeDays: null,
  isSample: false,
  originType: 'imported',
  city: 'Karachi',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  coverUrl: null,
  path: '/furniture/onyx-centre-table-karachi-f1',
  media: [],
  seller: { label: 'Verified seller — Karachi' },
};

export const SAMPLE_SUPPLY: PublicSupply = {
  id: 's1',
  refNumber: 'SS-1001',
  title: 'Diamond blade 14 inch',
  category: 'blades_discs',
  brand: 'Sample Brand',
  model: 'DB-350',
  madeIn: 'CN',
  description: null,
  specs: [],
  priceAmount: 4500,
  currency: 'PKR',
  priceUnit: 'per_piece',
  priceOnRequest: false,
  priceLabel: 'Rs 4,500 / piece',
  moq: 5,
  moqLabel: 'Minimum order: 5 pieces',
  stockStatus: 'in_stock',
  city: 'Lahore',
  sellerCountry: 'PK',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  coverUrl: null,
  path: '/supplies/diamond-blade-14-inch-lahore-s1',
  media: [],
  seller: { label: 'Verified seller — Lahore' },
};

export const SAMPLE_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n1',
    event: 'inquiry.reply',
    group: 'Leads',
    title: 'New reply on Q-1042',
    body: 'StoneMarket: The seller has 1,200 sq ft ready in 18 mm.',
    link: null,
    route: null,
    readAt: null,
    createdAt: '2026-01-05T09:30:00.000Z',
  },
  {
    id: 'n2',
    event: 'order.delivered',
    group: 'Orders',
    title: 'Order delivered',
    body: 'Your order of Ziarat White Marble was delivered. Tell us how it went.',
    link: null,
    route: null,
    readAt: '2026-01-04T10:00:00.000Z',
    createdAt: '2026-01-04T08:00:00.000Z',
  },
];
