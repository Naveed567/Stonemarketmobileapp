/**
 * Notification preferences — pure model (tested). The screen is a matrix of
 * switches; every change is sent on its own as the smallest patch the API
 * accepts (`PUT /api/notifications/preferences` merges per event + channel).
 */
import type { Channel, Channels, PrefEvent, Preferences, PreferencesPatch, QuietHours } from '../types';

export const CHANNELS: readonly { key: Channel; label: string }[] = [
  { key: 'inApp', label: 'In-app' },
  { key: 'email', label: 'Email' },
  { key: 'sms', label: 'SMS' },
];

export const DEFAULT_QUIET_HOURS: QuietHours = { enabled: false, start: '22:00', end: '08:00' };

/** Events under their group, groups in the order the API lists them. */
export const groupEvents = (events: readonly PrefEvent[]): { group: string; events: PrefEvent[] }[] => {
  const out: { group: string; events: PrefEvent[] }[] = [];
  for (const event of events) {
    const hit = out.find((g) => g.group === event.group);
    if (hit) hit.events.push(event);
    else out.push({ group: event.group, events: [event] });
  }
  return out;
};

/** Why a channel cannot reach this account (its switches are disabled), or null. */
export const channelReach = (prefs: Pick<Preferences, 'available' | 'contact'>): Record<Channel, string | null> => ({
  inApp: null,
  email: !prefs.available?.email ? 'Email is not available yet.' : !prefs.contact?.email ? 'Add an email to your account to get emails.' : null,
  sms: !prefs.available?.sms ? 'SMS is not available yet.' : !prefs.contact?.phone ? 'Add a phone number to your account to get SMS.' : null,
});

const sameQuiet = (a: QuietHours | null | undefined, b: QuietHours | null | undefined): boolean =>
  !!a === !!b && (!a || !b || (a.enabled === b.enabled && a.start === b.start && a.end === b.end));

/** Only the values that differ between two states; null when nothing changed. */
export const preferencesDiff = (before: Preferences, after: Preferences): PreferencesPatch | null => {
  const patch: PreferencesPatch = {};
  const prefs: Record<string, Partial<Channels>> = {};
  const saved = new Map(before.events.map((e) => [e.key, e.channels]));
  for (const event of after.events) {
    const was = saved.get(event.key);
    if (!was) continue;
    const changed: Partial<Channels> = {};
    for (const { key } of CHANNELS) if (event.channels[key] !== was[key]) changed[key] = event.channels[key];
    if (Object.keys(changed).length) prefs[event.key] = changed;
  }
  if (Object.keys(prefs).length) patch.prefs = prefs;
  if (after.quietHours && !sameQuiet(before.quietHours, after.quietHours)) patch.quietHours = { ...after.quietHours };
  if (after.push && before.push && after.push.enabled !== before.push.enabled) patch.push = after.push.enabled;
  return Object.keys(patch).length ? patch : null;
};

/** The state after a patch (the optimistic copy shown while the request runs). */
export const applyPreferencesPatch = (prefs: Preferences, patch: PreferencesPatch): Preferences => ({
  ...prefs,
  events: patch.prefs ? prefs.events.map((e) => (patch.prefs![e.key] ? { ...e, channels: { ...e.channels, ...patch.prefs![e.key] } } : e)) : prefs.events,
  quietHours: patch.quietHours ? { ...patch.quietHours } : prefs.quietHours,
  push: patch.push !== undefined && prefs.push ? { ...prefs.push, enabled: patch.push } : prefs.push,
});

/** The patch that undoes `patch` on top of `before` (rollback after a failed save). */
export const inversePatch = (before: Preferences, patch: PreferencesPatch): PreferencesPatch => {
  const undo: PreferencesPatch = {};
  if (patch.prefs) {
    undo.prefs = {};
    for (const [key, channels] of Object.entries(patch.prefs)) {
      const was = before.events.find((e) => e.key === key)?.channels;
      if (!was) continue;
      const back: Partial<Channels> = {};
      for (const c of Object.keys(channels) as Channel[]) back[c] = was[c];
      undo.prefs[key] = back;
    }
  }
  if (patch.quietHours) undo.quietHours = { ...(before.quietHours ?? DEFAULT_QUIET_HOURS) };
  if (patch.push !== undefined && before.push) undo.push = before.push.enabled;
  return undo;
};

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const isHHMM = (s: unknown): s is string => typeof s === 'string' && HHMM.test(s);

/** Why these quiet hours cannot be saved, or null (the API's rule). */
export const quietHoursProblem = (q: QuietHours): string | null => {
  if (!isHHMM(q.start) || !isHHMM(q.end)) return 'Choose a start and an end time.';
  if (q.enabled && q.start === q.end) return 'Quiet hours must start and end at different times.';
  return null;
};

/** "22:00" → "10:00 pm". */
export const timeLabel = (hhmm: string): string => {
  const m = HHMM.exec(hhmm);
  if (!m) return hhmm;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`;
};

/** Every half hour of the day, plus the saved value when it is not on a half hour. */
export const timeOptions = (current?: string): { value: string; label: string }[] => {
  const values = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
  if (current && isHHMM(current) && !values.includes(current)) values.push(current);
  return values.sort().map((value) => ({ value, label: timeLabel(value) }));
};
