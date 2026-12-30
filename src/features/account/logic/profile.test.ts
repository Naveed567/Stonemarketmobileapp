import type { Account } from '../types';

import { changedFields, lockReason, lockedFacts, profileFieldsOf, profileFormOf, profilePatch, profileProblems, websiteLooksValid } from './profile';

const user = { id: 'u1', role: 'buyer' as const, name: 'Test Buyer', phone: '03990000000', phoneE164: '+923990000000', email: null, city: 'Lahore', hasPassword: true, social: { google: false, facebook: false } };
const buyer: Account = { user, profile: null, locked: {} };
const seller: Account = {
  user: { ...user, role: 'seller', city: null },
  profile: {
    id: 'p1',
    businessName: 'Test Stones',
    contactName: null,
    city: 'Rawalpindi',
    marketArea: 'Westridge',
    whatsappNumber: '03990000000',
    description: null,
    website: null,
    country: 'PK',
    currency: 'PKR',
    phoneE164: '+923990000000',
    verificationStatus: 'verified',
  },
  locked: { country: 'Country is fixed.', currency: 'Currency is fixed.', businessName: 'Verified name.' },
};

describe('profile form', () => {
  it('a buyer edits name + city, a seller the profile fields', () => {
    expect(profileFieldsOf(buyer)).toEqual(['name', 'city']);
    expect(profileFieldsOf(seller)).toContain('businessName');
    expect(profileFormOf(buyer)).toMatchObject({ name: 'Test Buyer', city: 'Lahore', businessName: '' });
    expect(profileFormOf(seller)).toMatchObject({ city: 'Rawalpindi', contactName: '', whatsappNumber: '03990000000' });
  });

  it('an untouched form sends nothing', () => {
    expect(profilePatch(buyer, profileFormOf(buyer))).toEqual({});
    expect(profilePatch(seller, profileFormOf(seller))).toEqual({});
    expect(profilePatch(buyer, { ...profileFormOf(buyer), name: '  Test Buyer ' })).toEqual({});
  });

  it('sends only what changed, trimmed', () => {
    expect(profilePatch(buyer, { ...profileFormOf(buyer), name: ' New Name ' })).toEqual({ name: 'New Name' });
    expect(profilePatch(buyer, { ...profileFormOf(buyer), city: '' })).toEqual({ city: null });
    expect(profilePatch(seller, { ...profileFormOf(seller), contactName: 'Someone', marketArea: '' })).toEqual({ contactName: 'Someone', marketArea: '' });
  });

  it('never sends seller fields for a buyer', () => {
    expect(profilePatch(buyer, { ...profileFormOf(buyer), businessName: 'X', website: 'example.com' })).toEqual({});
  });

  it('never sends a locked field', () => {
    const form = { ...profileFormOf(seller), businessName: 'Another Name', website: 'example.com' };
    expect(changedFields(seller, form)).toEqual(['website']);
    expect(profilePatch(seller, form)).toEqual({ website: 'example.com' });
    expect(lockReason(seller, 'businessName')).toBe('Verified name.');
    expect(lockReason(seller, 'city')).toBeNull();
  });

  it('an unverified seller may change the business name', () => {
    const open: Account = { ...seller, locked: { country: 'x', currency: 'y' } };
    expect(profilePatch(open, { ...profileFormOf(open), businessName: 'Another Name' })).toEqual({ businessName: 'Another Name' });
    expect(profileProblems(open, { ...profileFormOf(open), businessName: ' ' })).toEqual({ businessName: 'Enter your business name' });
  });

  it('shows country and currency as read-only facts for a seller only', () => {
    expect(lockedFacts(buyer)).toEqual([]);
    expect(lockedFacts(seller).map((f) => f.key)).toEqual(['country', 'currency']);
    expect(lockedFacts(seller)[0]).toMatchObject({ value: 'PK', reason: 'Country is fixed.' });
  });
});

describe('profileProblems', () => {
  it('flags only changed fields', () => {
    expect(profileProblems(buyer, profileFormOf(buyer))).toEqual({});
    expect(profileProblems(buyer, { ...profileFormOf(buyer), name: '' })).toEqual({ name: 'Enter your name' });
    expect(profileProblems(buyer, { ...profileFormOf(buyer), name: 'x'.repeat(81) }).name).toMatch(/80/);
  });
  it('a buyer may clear the city, a seller may not', () => {
    expect(profileProblems(buyer, { ...profileFormOf(buyer), city: '' })).toEqual({});
    expect(profileProblems(seller, { ...profileFormOf(seller), city: '' })).toEqual({ city: 'Enter your city' });
  });
  it('checks the WhatsApp number and the website', () => {
    expect(profileProblems(seller, { ...profileFormOf(seller), whatsappNumber: '0300 1234567' })).toEqual({});
    expect(profileProblems(seller, { ...profileFormOf(seller), whatsappNumber: '12' }).whatsappNumber).toBeDefined();
    expect(profileProblems(seller, { ...profileFormOf(seller), whatsappNumber: '' }).whatsappNumber).toBeDefined();
    expect(profileProblems(seller, { ...profileFormOf(seller), website: 'not a site' }).website).toBeDefined();
  });
});

describe('websiteLooksValid', () => {
  it('accepts hosts with or without a scheme', () => {
    for (const ok of ['', 'example.com', 'https://example.com/shop', 'http://sub.example.pk', 'example.com:8080/x']) expect(websiteLooksValid(ok)).toBe(true);
  });
  it('refuses the rest', () => {
    for (const bad of ['example', 'ftp://example.com', 'user@example.com', 'my site.com', 'javascript://x.y']) expect(websiteLooksValid(bad)).toBe(false);
  });
});
