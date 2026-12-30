import { SNAPSHOT_MAX_AGE_MS, makeSnapshot, shouldPersistKey, usableState } from './persist.logic';

const NOW = 1_800_000_000_000;

describe('query cache on disk', () => {
  it('stores public catalogue data only', () => {
    expect(shouldPersistKey(['listings', 'feed', { city: 'lahore' }])).toBe(true);
    expect(shouldPersistKey(['mobile-config'])).toBe(true);
    expect(shouldPersistKey(['private', 'buyer', 'inquiries'])).toBe(false);
    expect(shouldPersistKey(['private', 'seller', 'listings'])).toBe(false);
    expect(shouldPersistKey(['account'])).toBe(false);
    expect(shouldPersistKey([])).toBe(false);
  });

  it('round-trips a fresh snapshot', () => {
    const raw = JSON.stringify(makeSnapshot({ queries: [1] }, '1.0.0', NOW));
    expect(usableState(raw, '1.0.0', NOW + 1000)).toEqual({ queries: [1] });
  });

  it('drops a snapshot of another app version, an old one, or one from the future', () => {
    const raw = JSON.stringify(makeSnapshot({ queries: [] }, '1.0.0', NOW));
    expect(usableState(raw, '1.1.0', NOW)).toBeNull();
    expect(usableState(raw, '1.0.0', NOW + SNAPSHOT_MAX_AGE_MS + 1)).toBeNull();
    expect(usableState(raw, '1.0.0', NOW - 5 * 60_000)).toBeNull();
  });

  it('survives a broken file', () => {
    expect(usableState(null, '1.0.0', NOW)).toBeNull();
    expect(usableState('{not json', '1.0.0', NOW)).toBeNull();
    expect(usableState('null', '1.0.0', NOW)).toBeNull();
    expect(usableState(JSON.stringify({ v: 1, app: '1.0.0', at: NOW, state: 'x' }), '1.0.0', NOW)).toBeNull();
  });
});
