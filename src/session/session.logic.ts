/**
 * Session rules — pure, tested in session.logic.test.ts.
 *
 * Buyer and seller are DIFFERENT accounts on the API (`User.role`; one phone
 * cannot be both). The app keeps one session per role and a "mode" that says
 * which one is in front.
 */
export type Role = 'buyer' | 'seller';
export const ROLES: readonly Role[] = ['buyer', 'seller'];

export type VerificationStatus = 'pending' | 'verified' | 'rejected';

/** `sellerProfile` of `GET /api/auth/me` (publicUser in the API's auth.controller). */
export interface SellerProfile {
  id: string;
  businessName: string;
  marketArea?: string | null;
  city: string | null;
  whatsappNumber?: string | null;
  description?: string | null;
  verificationStatus: VerificationStatus;
  rejectionReason?: string | null;
  managedByAdmin?: boolean;
  claimStatus?: string | null;
  verticals?: string[];
  requestedVerticals?: string[];
  lineTerms?: { line: string; version: string | number; acceptedAt: string }[];
  country?: string;
  currency?: string;
  phoneE164?: string | null;
  termsAcceptedAt?: string | null;
  termsVersion?: string | number | null;
}

/** The user object every sign-in route and `/api/auth/me` return. */
export interface SessionUser {
  id: string;
  phone: string | null;
  name: string;
  email?: string | null;
  avatarUrl?: string | null;
  role: Role | 'admin';
  city: string | null;
  sellerProfile: SellerProfile | null;
}

export interface Session {
  token: string;
  /** When this token was issued (ms since epoch) — drives the refresh rule. */
  issuedAt: number;
  user: SessionUser;
}

export type Sessions = Record<Role, Session | null>;
export const NO_SESSIONS: Sessions = { buyer: null, seller: null };

const DAY_MS = 24 * 60 * 60 * 1000;
/** Tokens slide: refresh on app start when the token is older than a day. */
export const REFRESH_AFTER_MS = DAY_MS;
/** The API's mobile session lasts 30 days from the last refresh. */
export const SESSION_MAX_AGE_MS = 30 * DAY_MS;

export const needsRefresh = (session: Pick<Session, 'issuedAt'>, now: number): boolean => now - session.issuedAt >= REFRESH_AFTER_MS;
export const isExpired = (session: Pick<Session, 'issuedAt'>, now: number): boolean => now - session.issuedAt >= SESSION_MAX_AGE_MS;

/** Which session slot a user belongs in; null for accounts the app does not serve (admins). */
export const sessionRoleOf = (user: Pick<SessionUser, 'role'> | null | undefined): Role | null =>
  user?.role === 'buyer' || user?.role === 'seller' ? user.role : null;

const cut = (value: string | null | undefined, max: number): string | null => (typeof value === 'string' ? value.slice(0, max) : null);

/**
 * The slice of the user kept on the device (SecureStore values must stay
 * small): enough to draw the account header and pick the right seller screen
 * before `/api/auth/me` answers.
 */
export const compactUser = (user: SessionUser): SessionUser => ({
  id: user.id,
  phone: user.phone ?? null,
  name: cut(user.name, 80) ?? '',
  email: cut(user.email, 120),
  avatarUrl: cut(user.avatarUrl, 300),
  role: user.role,
  city: cut(user.city, 60),
  sellerProfile: user.sellerProfile
    ? {
        id: user.sellerProfile.id,
        businessName: cut(user.sellerProfile.businessName, 100) ?? '',
        city: cut(user.sellerProfile.city, 60),
        verificationStatus: user.sellerProfile.verificationStatus,
        country: user.sellerProfile.country,
        currency: user.sellerProfile.currency,
        verticals: user.sellerProfile.verticals?.slice(0, 8),
      }
    : null,
});

export const serializeSession = (session: Session): string =>
  JSON.stringify({ v: 1, token: session.token, issuedAt: session.issuedAt, user: compactUser(session.user) });

/** Reads a stored session; anything malformed, expired or of the wrong role is dropped. */
export const parseSession = (raw: string | null | undefined, role: Role, now: number): Session | null => {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<Session> & { v?: number };
    if (typeof data.token !== 'string' || !data.token) return null;
    if (typeof data.issuedAt !== 'number' || !Number.isFinite(data.issuedAt)) return null;
    if (!data.user || typeof data.user.id !== 'string' || data.user.role !== role) return null;
    const session: Session = { token: data.token, issuedAt: data.issuedAt, user: data.user };
    return isExpired(session, now) ? null : session;
  } catch {
    return null;
  }
};

export type ModeSwitch = { action: 'switch'; mode: Role } | { action: 'sign-in'; role: Role };

/**
 * Switching mode: Buyer is always reachable (guests browse); Seller needs a
 * seller session — without one the app shows the seller sign-in instead.
 */
export const resolveModeSwitch = (target: Role, sessions: Sessions): ModeSwitch =>
  target === 'buyer' || sessions.seller ? { action: 'switch', mode: target } : { action: 'sign-in', role: 'seller' };

/** The mode to start in: the stored one, unless it needs a session that is gone. */
export const startMode = (stored: Role | null | undefined, sessions: Sessions): Role =>
  stored === 'seller' && sessions.seller ? 'seller' : 'buyer';

export type SignInOutcome =
  | { ok: true; role: Role; /** The account belongs to the other mode than the one the screen was for. */ switched: boolean }
  | { ok: false; message: string };

/** What to do with the user a sign-in route returned. */
export const signInOutcome = (user: Pick<SessionUser, 'role'> | null | undefined, expected: Role): SignInOutcome => {
  const role = sessionRoleOf(user);
  if (!role) return { ok: false, message: 'This account is for the StoneMarket team console. Sign in with a buyer or seller account.' };
  return { ok: true, role, switched: role !== expected };
};

export type SellerStage = 'no-profile' | 'pending' | 'rejected' | 'verified';

/** Where a seller account stands — decides what the seller side shows. */
export const sellerStageOf = (user: Pick<SessionUser, 'sellerProfile'> | null | undefined): SellerStage => {
  const profile = user?.sellerProfile;
  if (!profile) return 'no-profile';
  return profile.verificationStatus === 'verified' ? 'verified' : profile.verificationStatus === 'rejected' ? 'rejected' : 'pending';
};

/** "Ali Raza" → "AR" (avatar fallback). */
export const initialsOf = (name: string | null | undefined): string => {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const first = words[0]!.charAt(0);
  const last = words.length > 1 ? words[words.length - 1]!.charAt(0) : '';
  return `${first}${last}`.toUpperCase();
};

/** "Ali Raza" → "Ali". */
export const firstNameOf = (name: string | null | undefined): string => String(name ?? '').trim().split(/\s+/)[0] ?? '';
