import { formatDate, formatDateTime, formatStamp, formatTime, sameDay } from './dates';

describe('dates (Pakistan time)', () => {
  it('formats in Asia/Karachi regardless of the device zone', () => {
    expect(formatDate('2026-12-09T20:30:00Z')).toBe('10 Dec 2026'); // 01:30 on the 10th in Pakistan
    expect(formatTime('2026-12-09T10:05:00Z')).toBe('3:05 pm');
    expect(formatTime('2026-12-09T19:00:00Z')).toBe('12:00 am');
    expect(formatDateTime('2026-12-09T10:05:00Z')).toBe('9 Dec 2026, 3:05 pm');
    expect(formatDate('nope')).toBe('');
    expect(formatDate(null)).toBe('');
  });

  it('gives chat stamps relative to now', () => {
    const now = new Date('2026-12-09T12:00:00Z').getTime();
    expect(formatStamp('2026-12-09T10:05:00Z', now)).toBe('3:05 pm');
    expect(formatStamp('2026-12-08T10:05:00Z', now)).toBe('Yesterday');
    expect(formatStamp('2026-11-02T10:05:00Z', now)).toBe('2 Nov');
    expect(formatStamp('2025-11-02T10:05:00Z', now)).toBe('2 Nov 2025');
  });

  it('compares Pakistan days', () => {
    expect(sameDay('2026-12-09T18:59:00Z', '2026-12-09T19:01:00Z')).toBe(false);
    expect(sameDay('2026-12-09T01:00:00Z', '2026-12-09T10:00:00Z')).toBe(true);
  });
});
