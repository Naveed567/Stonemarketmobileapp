import { EMPTY_INBOX, badgeText, bellLabel, inboxReducer, markReadIn, parseStreamEvent, type Inbox } from './inbox.logic';
import type { AppNotification } from './types';

const note = (id: string, readAt: string | null = null): AppNotification => ({
  id,
  event: 'inquiry_reply',
  group: 'Leads',
  title: 'New reply',
  body: 'StoneMarket replied to your inquiry',
  link: '/inquiries/6b211242a9009249e38fedf7',
  route: '/inquiries/6b211242a9009249e38fedf7',
  readAt,
  createdAt: '2026-12-15T10:00:00.000Z',
});

describe('inbox reducer', () => {
  it('takes the server count and keeps the same object when nothing changed', () => {
    const three = inboxReducer(EMPTY_INBOX, { type: 'count', unread: 3 });
    expect(three.unread).toBe(3);
    expect(inboxReducer(three, { type: 'count', unread: 3 })).toBe(three);
    expect(inboxReducer(three, { type: 'count', unread: Number.NaN })).toBe(three);
    expect(inboxReducer(three, { type: 'count', unread: -2 })).toBe(three);
  });

  it('records an arrival, its count and bumps the arrival counter', () => {
    const next = inboxReducer({ unread: 1, last: null, arrivals: 4 }, { type: 'notification', notification: note('a'), unread: 2 });
    expect(next).toEqual({ unread: 2, last: note('a'), arrivals: 5 });
  });

  it('counts an arrival itself when the frame carried no count', () => {
    const next = inboxReducer({ unread: 1, last: null, arrivals: 0 }, { type: 'notification', notification: note('a'), unread: Number.NaN });
    expect(next.unread).toBe(2);
  });

  it('read-all empties the counter, reset forgets everything', () => {
    const busy: Inbox = { unread: 7, last: note('a'), arrivals: 2 };
    expect(inboxReducer(busy, { type: 'read-all' })).toEqual({ ...busy, unread: 0 });
    expect(inboxReducer(EMPTY_INBOX, { type: 'read-all' })).toBe(EMPTY_INBOX);
    expect(inboxReducer(busy, { type: 'reset' })).toBe(EMPTY_INBOX);
  });
});

describe('bell badge', () => {
  it('shows nothing, the number, or 99+', () => {
    expect(badgeText(0)).toBe('');
    expect(badgeText(1)).toBe('1');
    expect(badgeText(99)).toBe('99');
    expect(badgeText(100)).toBe('99+');
  });

  it('reads well for a screen reader', () => {
    expect(bellLabel(0)).toBe('Notifications');
    expect(bellLabel(4)).toBe('Notifications, 4 unread');
    expect(bellLabel(250)).toBe('Notifications, more than 99 unread');
  });
});

describe('stream frames', () => {
  it('reads ready / read / read_all', () => {
    expect(parseStreamEvent('ready', '{"unread":5}')).toEqual({ type: 'count', unread: 5 });
    expect(parseStreamEvent('read', '{"ref":{"id":"x"},"unread":4}')).toEqual({ type: 'count', unread: 4 });
    expect(parseStreamEvent('read_all', '{"ref":null,"unread":0}')).toEqual({ type: 'read-all' });
    expect(parseStreamEvent('read_all', null)).toEqual({ type: 'read-all' });
  });

  it('reads a notification with its route', () => {
    const event = parseStreamEvent('notification', JSON.stringify({ notification: note('n1'), unread: 1 }));
    expect(event).toEqual({ type: 'notification', notification: note('n1'), unread: 1 });
  });

  it('drops frames it cannot read', () => {
    expect(parseStreamEvent('ready', 'not json')).toBeNull();
    expect(parseStreamEvent('ready', '{}')).toBeNull();
    expect(parseStreamEvent('ready', null)).toBeNull();
    expect(parseStreamEvent('notification', '{"notification":{"nope":1}}')).toBeNull();
    expect(parseStreamEvent('notification', '{"notification":null,"unread":2}')).toEqual({ type: 'count', unread: 2 });
    expect(parseStreamEvent('revoke', '{"reason":"session_ended"}')).toBeNull();
  });
});

describe('markReadIn', () => {
  const rows = [note('a'), note('b', '2026-12-14T00:00:00.000Z'), note('c')];

  it('marks one row and leaves the others alone', () => {
    const next = markReadIn(rows, 'a', '2026-12-15T12:00:00.000Z');
    expect(next.map((r) => r.readAt)).toEqual(['2026-12-15T12:00:00.000Z', '2026-12-14T00:00:00.000Z', null]);
    expect(next[2]).toBe(rows[2]);
  });

  it('marks every unread row when no id is given', () => {
    expect(markReadIn(rows, null, 'T').map((r) => r.readAt)).toEqual(['T', '2026-12-14T00:00:00.000Z', 'T']);
  });

  it('returns the same array when nothing changed', () => {
    expect(markReadIn(rows, 'b', 'T')).toBe(rows);
    expect(markReadIn(rows, 'zzz', 'T')).toBe(rows);
  });
});
