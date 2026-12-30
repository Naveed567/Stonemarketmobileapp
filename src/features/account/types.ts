/** Shapes of `/api/account/*` and `/api/notifications/preferences` (web repo: modules/account, modules/notifications). */
import type { SessionUser } from '@/session';

export interface AccountUser {
  id: string;
  role: 'buyer' | 'seller' | 'admin';
  name: string;
  phone: string | null;
  phoneE164: string | null;
  email: string | null;
  city: string | null;
  hasPassword: boolean;
  social: { google: boolean; facebook: boolean };
}

/** Present only for a seller account (`profile: null` for a buyer). */
export interface AccountProfile {
  id: string;
  businessName: string;
  contactName: string | null;
  city: string | null;
  marketArea: string;
  whatsappNumber: string;
  description: string | null;
  website: string | null;
  country: string;
  currency: string;
  phoneE164: string | null;
  verificationStatus: string;
}

export interface Account {
  user: AccountUser;
  profile: AccountProfile | null;
  /** field → why it is read-only. */
  locked: Partial<Record<string, string>>;
}

export interface AccountResponse {
  account: Account;
}

export interface ProfileSaveResponse {
  changed: string[];
  account: Account;
  /** Absent when nothing changed. */
  user?: SessionUser;
}

/** What a route answers after it sent a one-time code. */
export interface OtpSent {
  sentTo?: string;
  cooldownSec?: number;
  expiresInSec?: number;
  /** Only from a development API with delivery switched off. */
  devCode?: string;
}

/** Password / phone / email changes end every other session; this device gets a new token. */
export interface SessionReissue {
  token?: string;
}

export interface ContactConfirmResponse extends SessionReissue {
  account: Account;
  user: SessionUser;
}

export interface DeletionRequest {
  id: string;
  status: 'pending' | 'handled' | 'cancelled';
  reason: string | null;
  requestedAt: string;
  dueAt: string;
  handledAt: string | null;
}

export interface DeletionState {
  request: DeletionRequest | null;
  days: number;
}

export interface DeletionCreated extends DeletionState {
  message: string;
  already?: boolean;
}

export type Channel = 'inApp' | 'email' | 'sms';
export type Channels = Record<Channel, boolean>;

export interface PrefEvent {
  key: string;
  label: string;
  description: string;
  group: string;
  defaults: Channels;
  channels: Channels;
}

export interface QuietHours {
  enabled: boolean;
  /** "HH:MM", Pakistan time. */
  start: string;
  end: string;
}

export interface Preferences {
  audience: string;
  events: PrefEvent[];
  quietHours?: QuietHours | null;
  emailDigest?: string;
  push?: { enabled: boolean; available: boolean; devices: number } | null;
  available: { email: boolean; sms: boolean };
  contact: { email: boolean; phone: boolean };
}

export interface PreferencesPatch {
  prefs?: Record<string, Partial<Channels>>;
  quietHours?: QuietHours;
  push?: boolean;
}
