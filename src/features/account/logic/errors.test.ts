import { accountErrorOf, accountErrorView, waitText, type AccountFlow } from './errors';

const REASONS = ['wrong', 'locked', 'expired', 'none', 'format', 'cooldown', 'target_cap', 'user_cap', 'taken', 'same', 'bad_password', 'no_password', 'weak_password', 'same_password', 'rate_limited', 'unavailable', 'delivery_failed'];
const FLOWS: AccountFlow[] = ['phone', 'email', 'password', 'delete', 'profile'];

describe('accountErrorView', () => {
  it('has clear copy for every reason in every flow', () => {
    for (const flow of FLOWS)
      for (const reason of REASONS) {
        const v = accountErrorView(flow, { reason, status: 400 });
        expect(v.message.length).toBeGreaterThan(10);
        expect(v.message).not.toMatch(/undefined|null|NaN/);
        expect(v.message).not.toMatch(/dealer/i);
      }
  });

  it('wrong code: shows the tries left under the code', () => {
    expect(accountErrorView('phone', { reason: 'wrong', attemptsLeft: 4 })).toMatchObject({ message: 'That code is not right — 4 tries left.', field: 'code', action: null });
    expect(accountErrorView('phone', { reason: 'wrong', attemptsLeft: 1 }).message).toBe('That code is not right — 1 try left.');
    expect(accountErrorView('phone', { reason: 'wrong' }).message).toMatch(/not right/);
  });

  it('dead codes offer a new code', () => {
    for (const reason of ['locked', 'expired', 'none']) expect(accountErrorView('email', { reason })).toMatchObject({ field: 'code', action: 'new-code' });
  });

  it('the profile route keeps its own "locked" message (a read-only field)', () => {
    expect(accountErrorView('profile', { reason: 'locked', message: 'StoneMarket verified this business name.' })).toMatchObject({ message: 'StoneMarket verified this business name.', field: null, action: null });
  });

  it('cooldown and caps carry the wait', () => {
    expect(accountErrorView('phone', { reason: 'cooldown', retryAfterSec: 42 })).toMatchObject({ message: 'Please wait 42 seconds before asking for another code.', retryAfterSec: 42 });
    expect(accountErrorView('phone', { reason: 'cooldown' }).retryAfterSec).toBe(60);
    expect(accountErrorView('phone', { reason: 'target_cap', retryAfterSec: 1500 }).message).toBe('Too many codes were sent to this number. Try again in about 25 minutes.');
    expect(accountErrorView('email', { reason: 'target_cap', retryAfterSec: 1500 }).message).toMatch(/this email/);
    expect(accountErrorView('email', { reason: 'user_cap', retryAfterSec: 3600 }).message).toBe('You asked for too many codes. Try again in about 1 hour.');
  });

  it('taken / same belong to the new value', () => {
    expect(accountErrorView('phone', { reason: 'taken' })).toMatchObject({ field: 'value' });
    expect(accountErrorView('phone', { reason: 'same' }).message).toBe('That is already your phone number.');
    expect(accountErrorView('email', { reason: 'same' }).message).toBe('That is already your email.');
  });

  it('password reasons land on the right field', () => {
    expect(accountErrorView('phone', { reason: 'bad_password' }).field).toBe('currentPassword');
    expect(accountErrorView('password', { reason: 'weak_password', message: 'Use letters as well as numbers' })).toMatchObject({ field: 'newPassword', message: 'Use letters as well as numbers' });
    expect(accountErrorView('password', { reason: 'same_password' }).field).toBe('newPassword');
  });

  it('no password → set one first', () => {
    expect(accountErrorView('email', { reason: 'no_password' })).toMatchObject({ action: 'set-password', field: null });
  });

  it('503 without a reason reads as unavailable', () => {
    expect(accountErrorView('phone', { status: 503, message: 'x' }).message).toMatch(/not available right now/);
    expect(accountErrorView('phone', { reason: 'unavailable', status: 503 }).message).toMatch(/Codes can't be sent/);
  });

  it('falls back to the server message, then to a generic one', () => {
    expect(accountErrorView('phone', { status: 400, message: 'Enter a valid phone number' }).message).toBe('Enter a valid phone number');
    expect(accountErrorView('phone', null).message).toMatch(/Something went wrong/);
    expect(accountErrorView('phone', { isOffline: true, reason: 'wrong', message: 'No connection.' }).message).toBe('No connection.');
  });
});

describe('accountErrorOf', () => {
  it('reads an ApiError-shaped object and survives anything else', () => {
    expect(accountErrorOf('phone', { reason: 'wrong', attemptsLeft: 2, status: 400, message: 'm' }).message).toMatch(/2 tries left/);
    expect(accountErrorOf('phone', 'boom').message).toMatch(/Something went wrong/);
    expect(accountErrorOf('phone', undefined).field).toBeNull();
  });
});

describe('waitText', () => {
  it('reads naturally', () => {
    expect(waitText(1)).toBe('1 second');
    expect(waitText(59)).toBe('59 seconds');
    expect(waitText(60)).toBe('1 minute');
    expect(waitText(61)).toBe('about 2 minutes');
    expect(waitText(3600)).toBe('about 1 hour');
    expect(waitText(0)).toBe('1 second');
  });
});
