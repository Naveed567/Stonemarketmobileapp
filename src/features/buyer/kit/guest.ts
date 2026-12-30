/**
 * Guest contact rules — the same for every inquiry / RFQ / booking a signed-out
 * buyer can send (`resolveInquiryBuyer` on the API): `name` (≤ 80) and `phone`
 * (10–15 digits, optional leading +). The honeypot field `website` is never
 * sent by the app. Pure — tested in guest.test.ts.
 */
import { normalizeIntlPhone, normalizePkPhone } from '@/lib/phone';

export interface GuestContact {
  name: string;
  phone: string;
  city?: string;
}

export interface GuestProblems {
  name?: string;
  phone?: string;
}

/** The phone as the API wants it ("03001234567" for Pakistan, "+9715…" otherwise), or null. */
export const guestPhone = (raw: string): string | null => {
  const pk = normalizePkPhone(raw);
  if (pk) return pk;
  const intl = normalizeIntlPhone(raw);
  if (intl) return intl;
  const digits = raw.replace(/\D/g, '');
  // A full international number typed without "+" (e.g. 971501234567).
  return !raw.trim().startsWith('0') && digits.length >= 11 && digits.length <= 15 ? `+${digits}` : null;
};

export const guestProblems = (guest: GuestContact): GuestProblems => {
  const problems: GuestProblems = {};
  const name = guest.name.trim();
  if (!name) problems.name = 'Enter your name';
  else if (name.length > 80) problems.name = 'That name is too long';
  if (!guest.phone.trim()) problems.phone = 'Enter your phone number';
  else if (!guestPhone(guest.phone)) problems.phone = 'Enter a mobile number like 0300 1234567, or with a country code (+971 …)';
  return problems;
};

export const guestIsValid = (guest: GuestContact): boolean => Object.keys(guestProblems(guest)).length === 0;

/**
 * Fields to merge into the request body. Signed in → nothing (the API ignores
 * guest fields then, and the account must not be overridden by typed text).
 */
export const guestBody = (signedIn: boolean, guest: GuestContact): { name?: string; phone?: string; city?: string } => {
  if (signedIn) return {};
  const phone = guestPhone(guest.phone);
  const city = guest.city?.trim().slice(0, 60);
  return { name: guest.name.trim().slice(0, 80), ...(phone ? { phone } : {}), ...(city ? { city } : {}) };
};
