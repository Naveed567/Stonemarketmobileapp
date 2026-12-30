/**
 * Inquiry flow — pure rules shared by the stone inquiry sheet and the ONE
 * confirmation screen every section lands on (`/inquiry-sent`). Ported from
 * the buyer site's `shared/components/inquiry-modal.tsx` and
 * `inquiry-confirmation.tsx`. Tested in model.test.ts.
 */
import { guestBody, guestPhone, guestProblems, type GuestContact } from '../kit/guest';

export type InquiryVertical = 'stone' | 'furniture' | 'supplies' | 'machinery' | 'blocks' | 'services';
export const INQUIRY_VERTICALS: readonly InquiryVertical[] = ['stone', 'furniture', 'supplies', 'machinery', 'blocks', 'services'];

/** The API's limit (`str(body, "message", { max: 2000 })`). */
export const MESSAGE_MAX = 2000;

/** What `POST /api/inquiries` answers (201). */
export interface InquiryResponse {
  inquiry: { id: string; refNumber?: string | null; listing?: { refNumber?: string | null; title?: string | null } | null };
  /** True when the API opened the thread for a signed-out buyer. */
  guest?: boolean;
  /** Guests only: "new" = a password-less account to claim, "existing" = sign in to read replies. */
  account?: 'new' | 'existing' | null;
}

/** The buyer site's example text (its textarea placeholder). */
export const inquiryPlaceholder = (stoneName: string): string =>
  `e.g. Is ${stoneName} available? I need it for a 1200 sq ft house in Rawalpindi. What is the best rate?`;

/** What the message field starts with — one tap sends it, and it is the question the desk answers first. */
export const defaultInquiryMessage = (stoneName: string): string => {
  const name = stoneName.trim();
  return name ? `Is ${name} available? What is the best rate?` : 'Is this available? What is the best rate?';
};

export interface InquiryDraft {
  listingId: string;
  message: string;
  signedIn: boolean;
  guest: GuestContact;
}

export interface InquiryProblems {
  message?: string;
  name?: string;
  phone?: string;
}

export const inquiryProblems = (draft: Pick<InquiryDraft, 'message' | 'signedIn' | 'guest'>): InquiryProblems => {
  const problems: InquiryProblems = draft.signedIn ? {} : { ...guestProblems(draft.guest) };
  const message = draft.message.trim();
  if (!message) problems.message = 'Please write a short message first.';
  else if (message.length > MESSAGE_MAX) problems.message = `Keep it under ${MESSAGE_MAX} characters.`;
  return problems;
};

/**
 * Body of `POST /api/inquiries`. A signed-in buyer sends only the listing and
 * the message; a guest adds name + phone. The honeypot field (`website`) is
 * never part of it.
 */
export const buildInquiryBody = (draft: InquiryDraft): { listingId: string; message: string; name?: string; phone?: string } => {
  const guest = guestBody(draft.signedIn, { name: draft.guest.name, phone: draft.guest.phone });
  return { listingId: draft.listingId, message: draft.message.trim().slice(0, MESSAGE_MAX), ...guest };
};

/** Query parameters of the confirmation screen (`appRoutes.inquirySent(...)`). */
export interface SentParams {
  ref?: string | null;
  vertical?: string;
  id?: string | null;
  guest?: '1';
  account?: 'new' | 'existing';
  phone?: string;
  title?: string;
}

/** From the API's answer to the confirmation screen's parameters. */
export const sentParamsOf = (response: InquiryResponse, context: { vertical: InquiryVertical; guestPhone?: string; title?: string }): SentParams => {
  const guest = !!response.guest;
  const phone = guest && context.guestPhone ? (guestPhone(context.guestPhone) ?? undefined) : undefined;
  return {
    ref: response.inquiry.refNumber ?? null,
    vertical: context.vertical,
    id: response.inquiry.id,
    ...(guest ? { guest: '1' as const, account: response.account === 'existing' ? ('existing' as const) : ('new' as const) } : {}),
    ...(phone ? { phone } : {}),
    ...(context.title ? { title: context.title.slice(0, 120) } : {}),
  };
};

/* ───────────── the confirmation screen ───────────── */

export interface SentInfo {
  ref: string | null;
  vertical: InquiryVertical;
  id: string | null;
  guest: boolean;
  account: 'new' | 'existing' | null;
  phone: string | null;
  title: string | null;
}

const one = (value: string | string[] | undefined): string => (Array.isArray(value) ? (value[0] ?? '') : (value ?? '')).trim();

/** Route parameters are untrusted text (a deep link can carry anything) — keep only what has the right shape. */
export const parseSentParams = (raw: Record<string, string | string[] | undefined>): SentInfo => {
  const vertical = one(raw.vertical) as InquiryVertical;
  const ref = one(raw.ref).toUpperCase();
  const id = one(raw.id).toLowerCase();
  const phone = one(raw.phone);
  const account = one(raw.account);
  const guest = one(raw.guest) === '1';
  return {
    ref: /^[A-Z]{1,3}-\d{1,12}$/.test(ref) ? ref : null,
    vertical: INQUIRY_VERTICALS.includes(vertical) ? vertical : 'stone',
    id: /^[a-f0-9]{24}$/.test(id) ? id : null,
    guest,
    account: guest ? (account === 'existing' ? 'existing' : 'new') : null,
    phone: /^\+?\d{10,15}$/.test(phone) ? phone : null,
    title: one(raw.title).slice(0, 120) || null,
  };
};

export const confirmationHeadline = (vertical: InquiryVertical): string =>
  vertical === 'services' ? 'Service booked through StoneMarket' : 'Got it — a StoneMarket advisor will call you within 24 hours.';

/** The WhatsApp text to the StoneMarket desk — the buyer site's, word for word. */
export const confirmationWhatsAppText = (ref: string | null): string => `Hi StoneMarket, my inquiry reference is ${ref ?? '(pending)'}.`;

export type FollowUp =
  /** Signed in: open the thread (or the booking, for services). */
  | { kind: 'thread'; label: string; note: null }
  /** Signed in now, but the inquiry was sent as a guest — it may belong to another number. */
  | { kind: 'inquiries'; label: string; note: null }
  /** Guest whose number already has an account with a login. */
  | { kind: 'sign-in'; label: string; note: string }
  /** Guest with a new, password-less account: claim it. */
  | { kind: 'sign-up'; label: string; note: string };

/**
 * The button under the reference number — exactly the buyer site's three
 * cases: signed in → "View conversation"; guest + existing account → "Sign in
 * to see replies"; guest + new account → "Create a password to track replies".
 */
export const followUpFor = (info: Pick<SentInfo, 'guest' | 'account' | 'id' | 'vertical'>, signedIn: boolean): FollowUp => {
  if (signedIn) {
    if (info.guest || !info.id) return { kind: 'inquiries', label: info.vertical === 'services' ? 'See your bookings' : 'See your inquiries', note: null };
    return { kind: 'thread', label: info.vertical === 'services' ? 'View booking' : 'View conversation', note: null };
  }
  if (info.account === 'existing')
    return { kind: 'sign-in', label: 'Sign in to see replies', note: 'This number already has a StoneMarket account — the reply lands in its inquiries.' };
  if (info.guest) return { kind: 'sign-up', label: 'Create a password to track replies', note: 'Optional — we will call you either way. A password lets you read the reply here.' };
  return { kind: 'sign-in', label: 'Sign in to see replies', note: 'Sign in to read the reply here.' };
};

/** "Need it fixed or polished?" shows under stone and furniture confirmations only (and only while Services is visible). */
export const showsServicesLine = (vertical: InquiryVertical): boolean => vertical === 'stone' || vertical === 'furniture';
