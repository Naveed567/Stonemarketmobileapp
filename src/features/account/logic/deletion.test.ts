import { daysLeftText, deleteReasonProblem, deletionBody, deletionView } from './deletion';

const NOW = Date.UTC(2026, 11, 15, 10, 0, 0);
const request = { id: 'r1', status: 'pending' as const, reason: ' Moving on ', requestedAt: '2026-12-10T20:30:00.000Z', dueAt: '2027-01-09T20:30:00.000Z', handledAt: null };

describe('deletionView', () => {
  it('none: no request, days from the API, then the config, then 30', () => {
    expect(deletionView({ request: null, days: 14 }, NOW)).toEqual({ kind: 'none', days: 14 });
    expect(deletionView(undefined, NOW, 21)).toEqual({ kind: 'none', days: 21 });
    expect(deletionView(null, NOW, Number.NaN)).toEqual({ kind: 'none', days: 30 });
  });
  it('pending: Pakistan dates and the days left', () => {
    // 20:30 UTC is already the next day in Pakistan (UTC+5)
    expect(deletionView({ request, days: 30 }, NOW)).toEqual({ kind: 'pending', days: 30, requestedOn: '11 Dec 2026', deleteBy: '10 Jan 2027', daysLeft: 26, overdue: false, reason: 'Moving on' });
  });
  it('pending past its date is overdue with no days left', () => {
    expect(deletionView({ request, days: 30 }, Date.UTC(2027, 0, 12))).toMatchObject({ kind: 'pending', daysLeft: 0, overdue: true });
  });
  it('a handled or cancelled request counts as none', () => {
    expect(deletionView({ request: { ...request, status: 'cancelled' }, days: 30 }, NOW).kind).toBe('none');
    expect(deletionView({ request: { ...request, status: 'handled' }, days: 30 }, NOW).kind).toBe('none');
  });
  it('survives a bad date', () => {
    expect(deletionView({ request: { ...request, dueAt: 'nope', reason: null }, days: 30 }, NOW)).toMatchObject({ kind: 'pending', deleteBy: '', daysLeft: 0, overdue: false, reason: null });
  });
});

describe('helpers', () => {
  it('daysLeftText', () => {
    expect(daysLeftText(26)).toBe('in 26 days');
    expect(daysLeftText(1)).toBe('within a day');
    expect(daysLeftText(0)).toBe('any day now');
  });
  it('reason is optional and capped at 500', () => {
    expect(deleteReasonProblem('')).toBeNull();
    expect(deleteReasonProblem('x'.repeat(500))).toBeNull();
    expect(deleteReasonProblem('x'.repeat(501))).toMatch(/500/);
  });
  it('body: password only when the account has one, reason only when given', () => {
    expect(deletionBody({ reason: '  ', password: 'secret-pass', hasPassword: true })).toEqual({ currentPassword: 'secret-pass' });
    expect(deletionBody({ reason: ' Too many apps ', password: '', hasPassword: false })).toEqual({ reason: 'Too many apps' });
  });
});
