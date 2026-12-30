/**
 * Services (provider) rows as `/api/fixers` returns them to the provider —
 * `fixers.controller.ts` (`getMyFixer`, `myItems`) and `shieldBooking(b, "seller")`
 * in `fixers.public.ts` of the web repo.
 */
import type { SellerMediaRow } from '@/features/media/types';
import type { FixerStatus, ItemStatus } from '@shared/fixers-schema';

export interface FixerMediaRow extends SellerMediaRow {
  itemId?: string | null;
  /** photo = the profile photo, intro_video = the profile video, item = portfolio media. */
  kind: 'photo' | 'intro_video' | 'item';
}

export interface FixerItem {
  id: string;
  /** Empty after the service type changed — the item needs a category again. */
  speciality: string;
  title: string;
  description?: string | null;
  stoneUsed?: string | null;
  city?: string | null;
  status: ItemStatus;
  rejectionReason?: string | null;
  sortOrder: number;
  media: FixerMediaRow[];
  /** Present on `/me/items` and after an update; not on the rows inside `/me`. */
  coverUrl?: string | null;
  updatedAt?: string;
}

export interface MyFixer {
  id: string;
  serviceType: string;
  specialities: string[];
  displayName: string;
  teamName?: string | null;
  intro?: string | null;
  experienceYears?: number | null;
  teamSize?: number | null;
  languages: string[];
  cities: string[];
  areas: string[];
  rateMin?: number | null;
  rateMax?: number | null;
  rateUnit: string;
  materialsNote?: string | null;
  availability: string;
  availableFrom?: string | null;
  status: FixerStatus;
  rejectionReason?: string | null;
  approvedItems: number;
  changesPending?: boolean;
  ratingAvg?: number | null;
  ratingCount: number;
  jobsDone: number;
  /** Every media row of the provider: profile photo, intro video AND item media. */
  media: FixerMediaRow[];
  items: FixerItem[];
  /** The profile photo. */
  coverUrl?: string | null;
}

export interface MyFixerResponse {
  fixer: MyFixer | null;
  advancePercent: number;
}

/** The quote as the PROVIDER may see it: labour, materials, the StoneMarket fee line and the payout — never the total or the advance. */
export interface ProviderQuote {
  labourRate?: number | null;
  labourAmount?: number | null;
  materialsAmount?: number | null;
  feeMode?: string | null;
  feeValue?: number | null;
  feeAmount?: number | null;
  payoutAmount?: number | null;
}

export interface BookingMessage {
  id: string;
  sender: 'buyer' | 'seller' | 'admin';
  /** May be empty when the message is only files. */
  body: string;
  /** Photos / videos / voice notes sent from the web (`chatMessageOut`) — the app shows that they exist, not the files yet. */
  attachments?: { kind?: string }[] | null;
  createdAt: string;
}

export interface ProviderBooking {
  id: string;
  refNumber: string | null;
  status: string;
  serviceType: string;
  speciality?: string | null;
  areaSqft?: number | null;
  city: string;
  /** Null until a provider is assigned (part of the address). */
  area?: string | null;
  stoneText?: string | null;
  preferredDate?: string | null;
  notes?: string | null;
  sitePhotoUrls: string[];
  startDate?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  buyerConfirmedAt?: string | null;
  providerAcceptedAt?: string | null;
  cancelReason?: string | null;
  createdAt: string;
  updatedAt: string;
  statusHistory: { status: string; note?: string | null; at: string }[];
  messages: BookingMessage[];
  quote: ProviderQuote;
  /** Sent by the API only from `assigned` on. */
  buyer: { firstName: string; phone: string; address: string } | null;
}
