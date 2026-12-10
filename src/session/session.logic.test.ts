import {
  NO_SESSIONS,
  REFRESH_AFTER_MS,
  SESSION_MAX_AGE_MS,
  compactUser,
  firstNameOf,
  initialsOf,
  isExpired,
  needsRefresh,
  parseSession,
  resolveModeSwitch,
  sellerStageOf,
  serializeSession,
  sessionRoleOf,
  signInOutcome,
  startMode,
  type Session,
  type SessionUser,
} from './session.logic';

const NOW = 1_800_000_000_000;

const buyer: SessionUser = { id: 'b1', phone: '03001234567', name: 'Ali Raza', role: 'buyer', city: 'Lahore', sellerProfile: null };
const seller: SessionUser = {
  id: 's1',
  phone: '03111234567',
  name: 'Sana Khan',
  role: 'seller',
  city: null,
  sellerProfile: {
    id: 'p1',
    businessName: 'Stone House',
    city: 'Rawalpindi',
    verificationStatus: 'verified',
    description: 'x'.repeat(1000),
    country: 'PK',
    currency: 'PKR',
    verticals: ['STONE', 'MACHINERY'],
    lineTerms: [{ line: 'MACHINERY', version: 1, acceptedAt: '2026-01-01' }],
  },
};
const session = (user: SessionUser, issuedAt = NOW): Session => ({ token: 'tok', issuedAt, user });

describe('refresh and expiry', () => {
  it('refreshes a token older than a day', () => {
    expect(needsRefresh({ issuedAt: NOW - REFRESH_AFTER_MS + 1 }, NOW)).toBe(false);
    expect(needsRefresh({ issuedAt: NOW - REFRESH_AFTER_MS }, NOW)).toBe(true);
  });
  it('expires after 30 days without a refresh', () => {
    expect(isExpired({ issuedAt: NOW - SESSION_MAX_AGE_MS + 1 }, NOW)).toBe(false);
    expect(isExpired({ issuedAt: NOW - SESSION_MAX_AGE_MS }, NOW)).toBe(true);
  });
});

describe('stored sessions', () => {
  it('round-trips and keeps the stored value small', () => {
    const raw = serializeSession(session(seller));
    expect(raw.length).toBeLessThan(1500);
    expect(raw).not.toContain('xxxxxxxxxx'); // the long description is not stored
    const back = parseSession(raw, 'seller', NOW);
    expect(back?.token).toBe('tok');
    expect(back?.user.sellerProfile?.verificationStatus).toBe('verified');
    expect(back?.user.sellerProfile?.businessName).toBe('Stone House');
  });
  it('drops anything malformed, expired or of the wrong role', () => {
    expect(parseSession(null, 'buyer', NOW)).toBeNull();
    expect(parseSession('not json', 'buyer', NOW)).toBeNull();
    expect(parseSession(JSON.stringify({ token: '', issuedAt: NOW, user: buyer }), 'buyer', NOW)).toBeNull();
    expect(parseSession(JSON.stringify({ token: 't', user: buyer }), 'buyer', NOW)).toBeNull();
    expect(parseSession(serializeSession(session(buyer)), 'seller', NOW)).toBeNull();
    expect(parseSession(serializeSession(session(buyer, NOW - SESSION_MAX_AGE_MS)), 'buyer', NOW)).toBeNull();
  });
  it('compactUser keeps only what the first screen needs', () => {
    const c = compactUser(seller);
    expect(c.sellerProfile).toEqual({ id: 'p1', businessName: 'Stone House', city: 'Rawalpindi', verificationStatus: 'verified', country: 'PK', currency: 'PKR', verticals: ['STONE', 'MACHINERY'] });
    expect(compactUser(buyer).sellerProfile).toBeNull();
  });
});

describe('roles and modes', () => {
  it('maps a user to its session slot; admins have none', () => {
    expect(sessionRoleOf(buyer)).toBe('buyer');
    expect(sessionRoleOf(seller)).toBe('seller');
    expect(sessionRoleOf({ role: 'admin' })).toBeNull();
    expect(sessionRoleOf(null)).toBeNull();
  });
  it('sign-in lands in the account’s own mode and refuses admins', () => {
    expect(signInOutcome(buyer, 'buyer')).toEqual({ ok: true, role: 'buyer', switched: false });
    expect(signInOutcome(seller, 'buyer')).toEqual({ ok: true, role: 'seller', switched: true });
    expect(signInOutcome({ role: 'admin' }, 'seller').ok).toBe(false);
    expect(signInOutcome(undefined, 'buyer').ok).toBe(false);
  });
  it('buyer mode is always reachable; seller mode needs a seller session', () => {
    expect(resolveModeSwitch('buyer', NO_SESSIONS)).toEqual({ action: 'switch', mode: 'buyer' });
    expect(resolveModeSwitch('seller', NO_SESSIONS)).toEqual({ action: 'sign-in', role: 'seller' });
    expect(resolveModeSwitch('seller', { buyer: session(buyer), seller: null })).toEqual({ action: 'sign-in', role: 'seller' });
    expect(resolveModeSwitch('seller', { buyer: null, seller: session(seller) })).toEqual({ action: 'switch', mode: 'seller' });
  });
  it('starts in the stored mode unless its session is gone', () => {
    expect(startMode('seller', { buyer: null, seller: session(seller) })).toBe('seller');
    expect(startMode('seller', NO_SESSIONS)).toBe('buyer');
    expect(startMode(null, { buyer: null, seller: session(seller) })).toBe('buyer');
    expect(startMode('buyer', NO_SESSIONS)).toBe('buyer');
  });
});

describe('seller stage', () => {
  it('follows the profile', () => {
    expect(sellerStageOf({ sellerProfile: null })).toBe('no-profile');
    expect(sellerStageOf(seller)).toBe('verified');
    expect(sellerStageOf({ sellerProfile: { ...seller.sellerProfile!, verificationStatus: 'pending' } })).toBe('pending');
    expect(sellerStageOf({ sellerProfile: { ...seller.sellerProfile!, verificationStatus: 'rejected' } })).toBe('rejected');
  });
});

describe('names', () => {
  it('initials and first name', () => {
    expect(initialsOf('Ali Raza')).toBe('AR');
    expect(initialsOf('  sana  ')).toBe('S');
    expect(initialsOf('Muhammad Ali Khan')).toBe('MK');
    expect(initialsOf('')).toBe('');
    expect(initialsOf(null)).toBe('');
    expect(firstNameOf('Ali Raza')).toBe('Ali');
    expect(firstNameOf(undefined)).toBe('');
  });
});
