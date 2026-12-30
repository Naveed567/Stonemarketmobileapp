import type { Preferences } from '../types';

import { applyPreferencesPatch, channelReach, groupEvents, inversePatch, preferencesDiff, quietHoursProblem, timeLabel, timeOptions } from './prefs';

const event = (key: string, group: string, channels = { inApp: true, email: true, sms: false }) => ({ key, group, label: key, description: '', defaults: channels, channels });
const base: Preferences = {
  audience: 'buyer',
  events: [event('inquiry_reply', 'Leads'), event('buyer_order_update', 'Orders'), event('lead_message', 'Leads')],
  quietHours: { enabled: false, start: '22:00', end: '08:00' },
  push: { enabled: true, available: false, devices: 0 },
  available: { email: true, sms: false },
  contact: { email: false, phone: true },
};

describe('groupEvents', () => {
  it('keeps the API order of groups and events', () => {
    const groups = groupEvents(base.events);
    expect(groups.map((g) => g.group)).toEqual(['Leads', 'Orders']);
    expect(groups[0]!.events.map((e) => e.key)).toEqual(['inquiry_reply', 'lead_message']);
  });
});

describe('channelReach', () => {
  it('explains an unavailable channel and a missing address', () => {
    expect(channelReach(base)).toEqual({ inApp: null, email: 'Add an email to your account to get emails.', sms: 'SMS is not available yet.' });
    expect(channelReach({ available: { email: true, sms: true }, contact: { email: true, phone: true } })).toEqual({ inApp: null, email: null, sms: null });
    expect(channelReach({ available: { email: true, sms: true }, contact: { email: true, phone: false } }).sms).toMatch(/phone number/);
  });
});

describe('preferencesDiff', () => {
  it('is null when nothing changed', () => {
    expect(preferencesDiff(base, base)).toBeNull();
    expect(preferencesDiff(base, applyPreferencesPatch(base, {}))).toBeNull();
  });
  it('carries only the changed channel of the changed event', () => {
    const after = applyPreferencesPatch(base, { prefs: { inquiry_reply: { email: false } } });
    expect(preferencesDiff(base, after)).toEqual({ prefs: { inquiry_reply: { email: false } } });
  });
  it('carries quiet hours whole and push as a boolean', () => {
    const after = applyPreferencesPatch(base, { quietHours: { enabled: true, start: '23:00', end: '07:00' }, push: false });
    expect(preferencesDiff(base, after)).toEqual({ quietHours: { enabled: true, start: '23:00', end: '07:00' }, push: false });
  });
  it('ignores events the saved state does not have', () => {
    expect(preferencesDiff(base, { ...base, events: [...base.events, event('new_one', 'Leads', { inApp: false, email: false, sms: false })] })).toBeNull();
  });
});

describe('applyPreferencesPatch / inversePatch', () => {
  it('applies without touching the original', () => {
    const after = applyPreferencesPatch(base, { prefs: { buyer_order_update: { sms: true } }, push: false });
    expect(after.events[1]!.channels).toEqual({ inApp: true, email: true, sms: true });
    expect(after.push?.enabled).toBe(false);
    expect(base.events[1]!.channels.sms).toBe(false);
    expect(base.push?.enabled).toBe(true);
  });
  it('a patch followed by its inverse is the original', () => {
    const patch = { prefs: { inquiry_reply: { inApp: false, sms: true } }, quietHours: { enabled: true, start: '21:00', end: '06:00' }, push: false };
    const undone = applyPreferencesPatch(applyPreferencesPatch(base, patch), inversePatch(base, patch));
    expect(undone).toEqual(base);
    expect(inversePatch(base, { prefs: { inquiry_reply: { email: false } } })).toEqual({ prefs: { inquiry_reply: { email: true } } });
  });
  it('leaves push alone when the account has none', () => {
    const noPush = { ...base, push: null };
    expect(applyPreferencesPatch(noPush, { push: false }).push).toBeNull();
  });
});

describe('quiet hours', () => {
  it('validates like the API', () => {
    expect(quietHoursProblem({ enabled: true, start: '22:00', end: '08:00' })).toBeNull();
    expect(quietHoursProblem({ enabled: true, start: '22:00', end: '22:00' })).toMatch(/different/);
    expect(quietHoursProblem({ enabled: false, start: '22:00', end: '22:00' })).toBeNull();
    expect(quietHoursProblem({ enabled: true, start: '25:00', end: '08:00' })).toMatch(/Choose/);
  });
  it('labels times on a 12-hour clock', () => {
    expect(timeLabel('00:00')).toBe('12:00 am');
    expect(timeLabel('12:30')).toBe('12:30 pm');
    expect(timeLabel('22:00')).toBe('10:00 pm');
    expect(timeLabel('nope')).toBe('nope');
  });
  it('offers every half hour plus an off-grid saved value', () => {
    expect(timeOptions()).toHaveLength(48);
    const withOdd = timeOptions('22:15');
    expect(withOdd).toHaveLength(49);
    expect(withOdd.map((o) => o.value).indexOf('22:15')).toBe(withOdd.map((o) => o.value).indexOf('22:00') + 1);
  });
});
